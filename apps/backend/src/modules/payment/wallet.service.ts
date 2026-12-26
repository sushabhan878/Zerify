import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { CashfreePaymentProvider } from './providers/cashfree/cashfree.provider';
import {
  AddMoneyPaymentStatus,
  WalletTransactionType,
  WalletTransactionStatus,
  Prisma,
  FinancialAccountType,
  LedgerDirection,
  PayoutStatus,
} from '@prisma/client';
import { AddMoneyDto } from './dto/add-money.dto';
import { WithdrawMoneyDto } from './dto/withdraw-money.dto';
import { resolveCashfreeBankCode } from './utils/cashfree-banks';
import { LedgerService } from './ledger.service';
import { PayoutRejectedError } from './payment-provider.interface';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cashfreeProvider: CashfreePaymentProvider,
    private readonly configService: ConfigService,
    private readonly ledgerService: LedgerService,
  ) {}

  /**
   * Resolves or initializes the brand wallet for a given user.
   */
  async getOrCreateWallet(userId: string) {
    const brandProfile = await this.prisma.brandProfile.findUnique({
      where: { userId },
      include: { user: true },
    });

    if (!brandProfile) {
      throw new NotFoundException('Brand profile not found for this user account');
    }

    let wallet = await this.prisma.brandWallet.findUnique({
      where: { brandId: brandProfile.id },
      include: {
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!wallet) {
      wallet = await this.prisma.brandWallet.create({
        data: {
          brandId: brandProfile.id,
          currency: 'INR',
          balancePaise: BigInt(0),
        },
        include: {
          transactions: true,
        },
      });
      this.logger.log(`Created new BrandWallet for brandProfile ${brandProfile.id}`);
    }

    const balancePaise = Number(wallet.balancePaise);
    const balance = balancePaise / 100;
    const escrowSetup = (brandProfile.escrowSetup as any) || {};
    const savedUpiIds: string[] = Array.isArray(escrowSetup.savedUpiIds) ? escrowSetup.savedUpiIds : [];
    const savedBankAccounts: any[] = Array.isArray(escrowSetup.savedBankAccounts) ? escrowSetup.savedBankAccounts : [];

    return {
      id: wallet.id,
      brandId: wallet.brandId,
      currency: wallet.currency,
      balancePaise: wallet.balancePaise.toString(),
      balance,
      savedUpiIds,
      savedBankAccounts,
      createdAt: wallet.createdAt,
      updatedAt: wallet.updatedAt,
      transactions: wallet.transactions.map((tx) => ({
        id: tx.id,
        walletId: tx.walletId,
        paymentId: tx.paymentId,
        type: tx.type,
        status: tx.status,
        amount: Number(tx.amountPaise) / 100,
        amountPaise: tx.amountPaise.toString(),
        currency: tx.currency,
        description: tx.description,
        createdAt: tx.createdAt,
      })),
    };
  }

  /**
   * Initiates adding funds to brand wallet via Cashfree Payment Gateway.
   */
  async addMoney(userId: string, dto: AddMoneyDto) {
    const brandProfile = await this.prisma.brandProfile.findUnique({
      where: { userId },
      include: { user: true },
    });

    if (!brandProfile) {
      throw new NotFoundException('Brand profile not found. Please complete profile setup first.');
    }

    // Ensure wallet exists
    let wallet = await this.prisma.brandWallet.findUnique({
      where: { brandId: brandProfile.id },
    });

    if (!wallet) {
      wallet = await this.prisma.brandWallet.create({
        data: {
          brandId: brandProfile.id,
          currency: 'INR',
          balancePaise: BigInt(0),
        },
      });
    }

    const currency = dto.currency || 'INR';
    const amountPaise = BigInt(Math.round(dto.amount * 100));
    const idempotencyKey =
      dto.idempotencyKey ||
      `topup_${brandProfile.id.slice(0, 8)}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Check idempotency for existing order
    const existing = await this.prisma.addMoneyPayment.findUnique({
      where: {
        brandId_idempotencyKey: {
          brandId: brandProfile.id,
          idempotencyKey,
        },
      },
    });

    if (existing) {
      if (existing.status === AddMoneyPaymentStatus.PAID) {
        throw new ConflictException('Payment for this order has already been completed.');
      }
      return {
        id: existing.id,
        providerOrderId: existing.providerOrderId,
        paymentSessionId: existing.providerSessionId,
        paymentUrl: existing.paymentUrl,
        amount: Number(existing.amountPaise) / 100,
        currency: existing.currency,
        status: existing.status,
      };
    }

    // Generate unique internal ID and Cashfree provider order ID
    const paymentId = `topup_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const returnUrl =
      dto.returnUrl ||
      this.configService.get<string>(
        'CASHFREE_RETURN_URL',
        'http://localhost:3000/dashboard?tab=payments&status=success',
      );

    const customerId = `cust_${brandProfile.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30)}`;
    const customerPhone =
      (brandProfile as any).contactPhone ||
      (brandProfile as any).phone ||
      (brandProfile.user as any)?.phone ||
      '9999999999';
    const customerEmail = brandProfile.user?.email || 'billing@zerify.in';
    const customerName = brandProfile.companyName || brandProfile.user?.name || 'Zerify Brand';

    // Create Order with Cashfree
    const cfOrder = await this.cashfreeProvider.createOrder({
      paymentId,
      amountMinor: Number(amountPaise),
      currency,
      orderDescription: `Zerify Wallet Top-up ₹${dto.amount}`,
      returnUrl,
      paymentMethods: dto.paymentMethod === 'card' ? 'cc,dc' : undefined,
      customer: {
        customerId,
        customerPhone,
        customerEmail,
        customerName,
      },
    });

    // Store AddMoneyPayment record
    const payment = await this.prisma.addMoneyPayment.create({
      data: {
        id: paymentId,
        brandId: brandProfile.id,
        walletId: wallet.id,
        provider: 'cashfree',
        providerOrderId: cfOrder.providerOrderId,
        providerSessionId: cfOrder.paymentSessionId || null,
        paymentUrl: cfOrder.paymentUrl || null,
        amountPaise,
        currency,
        status: AddMoneyPaymentStatus.PENDING,
        idempotencyKey,
      },
    });

    this.logger.log(
      `Initialized AddMoneyPayment ${payment.id} (Order: ${cfOrder.providerOrderId}) for ₹${dto.amount}`,
    );

    let upiCollectInitiated = false;
    let qrCodeData: string | null = null;
    let upiCollectResponse: any = null;
    let netbankingUrl: string | null = null;

    if (cfOrder.paymentSessionId) {
      const isSandbox = this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox') === 'sandbox';

      // 1. Dynamic QR Code flow
      if (dto.channel === 'qrcode') {
        try {
          const qrResponse: any = await this.cashfreeProvider.paySession(cfOrder.paymentSessionId, {
            upi: { channel: 'qrcode' },
          });
          qrCodeData = qrResponse?.data?.payload?.qrcode || null;
          this.logger.log(`Generated dynamic Cashfree QR Code for order ${payment.id}`);
        } catch (err: any) {
          this.logger.warn(`Cashfree QR generation note: ${err.message}`);
        }
      }
      // 2. UPI VPA Collect request flow
      else if (dto.upiId && dto.upiId.trim()) {
        const cleanUpi = dto.upiId.trim();

        // If requested, save UPI ID for future quick payments
        if (dto.saveUpiId) {
          await this.persistSavedUpiId(brandProfile.id, cleanUpi);
        }

        try {
          upiCollectResponse = await this.cashfreeProvider.paySession(cfOrder.paymentSessionId, {
            upi: {
              channel: 'collect',
              upi_id: cleanUpi,
            },
          });
          upiCollectInitiated = true;
          this.logger.log(`Initiated UPI collect request to ${cleanUpi} for payment ${payment.id}`);

          // In sandbox environment only, simulate test approval
          const cfPaymentId = upiCollectResponse?.cf_payment_id ? String(upiCollectResponse.cf_payment_id) : null;
          if (isSandbox && cfPaymentId) {
            const simStatus = cleanUpi.toLowerCase().includes('fail') ? 'FAILED' : 'SUCCESS';
            await this.cashfreeProvider.simulatePayment(cfPaymentId, simStatus).catch((err) => {
              this.logger.warn(`Sandbox simulate notice: ${err.message}`);
            });
            this.logger.log(`Sandbox: Simulated payment status ${simStatus} for payment ID ${cfPaymentId}`);
          }
        } catch (err: any) {
          this.logger.warn(`Direct UPI collect session call note: ${err.message}`);
        }
      }
      // 3. NetBanking payment flow. Cards are paid in Cashfree's own checkout, never here.
      else if (dto.paymentMethod === 'netbanking') {
        try {
          const numericBankCode = resolveCashfreeBankCode(dto.bankCode, isSandbox);
          const nbPayload = {
            netbanking: {
              channel: 'link',
              netbanking_bank_code: numericBankCode,
            },
          };

          let cfPaymentId: string | null = null;
          let isSimulatedSandboxNb = false;

          try {
            const nbResponse: any = await this.cashfreeProvider.paySession(cfOrder.paymentSessionId, nbPayload);
            cfPaymentId = nbResponse?.cf_payment_id ? String(nbResponse.cf_payment_id) : null;
            netbankingUrl = nbResponse?.data?.url || nbResponse?.payment_url || null;
            this.logger.log(`Initiated NetBanking payment for order ${payment.id} (Bank: ${numericBankCode})`);
          } catch (payErr: any) {
            const errMsg = payErr.message || '';
            if (
              isSandbox &&
              (errMsg.includes('mode not enabled') ||
                errMsg.includes('disabled mode') ||
                errMsg.includes('feature is not enabled'))
            ) {
              this.logger.warn(`Cashfree sandbox NetBanking mode restriction: ${errMsg}. Activating Sandbox NetBanking simulation.`);
              isSimulatedSandboxNb = true;
            } else {
              throw payErr;
            }
          }

          if (isSimulatedSandboxNb) {
            const simPaymentId = `sim_nb_${numericBankCode}_${Date.now()}`;
            await this.prisma.addMoneyPayment.update({
              where: { id: payment.id },
              data: { providerPaymentId: simPaymentId },
            });
            this.logger.log(`Sandbox: Registered simulated NetBanking payment ${simPaymentId} for order ${payment.id}`);
          } else if (isSandbox && cfPaymentId) {
            await this.cashfreeProvider.simulatePayment(cfPaymentId, 'SUCCESS').catch((err) => {
              this.logger.warn(`Sandbox simulate NetBanking notice: ${err.message}`);
            });
            this.logger.log(`Sandbox: Simulated NetBanking status SUCCESS for payment ID ${cfPaymentId}`);
          }

          if (netbankingUrl) {
            await this.prisma.addMoneyPayment.update({
              where: { id: payment.id },
              data: { paymentUrl: netbankingUrl },
            });
          }
        } catch (err: any) {
          this.logger.error(`Cashfree NetBanking payment error: ${err.message}`);
          throw new BadRequestException(err.message || 'NetBanking payment initiation failed');
        }
      }
    }

    return {
      id: payment.id,
      providerOrderId: payment.providerOrderId,
      paymentSessionId: payment.providerSessionId,
      paymentUrl: netbankingUrl || payment.paymentUrl,
      amount: dto.amount,
      currency: payment.currency,
      status: payment.status,
      upiCollectInitiated,
      upiId: dto.upiId || undefined,
      qrCode: qrCodeData,
    };
  }

  /**
   * Verifies an AddMoneyPayment with Cashfree and credits the wallet atomically.
   */
  async verifyAddMoneyPayment(userId: string, paymentIdentifier: string) {
    const brandProfile = await this.prisma.brandProfile.findUnique({
      where: { userId },
    });

    if (!brandProfile) {
      throw new NotFoundException('Brand profile not found');
    }

    const payment = await this.prisma.addMoneyPayment.findFirst({
      where: {
        brandId: brandProfile.id,
        OR: [
          { id: paymentIdentifier },
          { providerOrderId: paymentIdentifier },
        ],
      },
      include: { wallet: true },
    });

    if (!payment) {
      throw new NotFoundException(`Payment record '${paymentIdentifier}' not found`);
    }

    // If already paid, return early (idempotent)
    if (payment.status === AddMoneyPaymentStatus.PAID) {
      return {
        id: payment.id,
        providerOrderId: payment.providerOrderId,
        status: AddMoneyPaymentStatus.PAID,
        creditedAt: payment.creditedAt,
        amount: Number(payment.amountPaise) / 100,
        currency: payment.currency,
        walletBalance: Number(payment.wallet.balancePaise) / 100,
        message: 'Payment has already been successfully credited',
      };
    }

    // Inquire Cashfree for ground truth order status
    const cfStatus = await this.cashfreeProvider.getOrder(payment.providerOrderId);

    const isSandbox = this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox') === 'sandbox';
    const simulationAllowed =
      isSandbox && this.configService.get<string>('ALLOW_PAYMENT_SIMULATION') === 'true';

    if (
      cfStatus.status === 'SUCCESSFUL' ||
      (simulationAllowed && payment.providerPaymentId?.startsWith('sim_nb_'))
    ) {
      const updatedWallet = await this.creditWalletAtomically({
        paymentId: payment.id,
        walletId: payment.walletId,
        amountPaise: payment.amountPaise,
        currency: payment.currency,
        providerPaymentId: cfStatus.providerPaymentId || payment.providerPaymentId || null,
      });

      return {
        id: payment.id,
        providerOrderId: payment.providerOrderId,
        providerPaymentId: cfStatus.providerPaymentId || payment.providerPaymentId,
        status: AddMoneyPaymentStatus.PAID,
        amount: Number(payment.amountPaise) / 100,
        currency: payment.currency,
        walletBalance: Number(updatedWallet.balancePaise) / 100,
        message: 'Payment verified and funds successfully credited to Zerify Wallet',
      };
    } else if (cfStatus.status === 'FAILED') {
      await this.prisma.addMoneyPayment.update({
        where: { id: payment.id },
        data: { status: AddMoneyPaymentStatus.FAILED },
      });

      return {
        id: payment.id,
        providerOrderId: payment.providerOrderId,
        status: AddMoneyPaymentStatus.FAILED,
        amount: Number(payment.amountPaise) / 100,
        currency: payment.currency,
        failureReason: cfStatus.failureReason || 'The payment was declined',
      };
    }

    // Still pending / active
    return {
      id: payment.id,
      providerOrderId: payment.providerOrderId,
      status: AddMoneyPaymentStatus.PENDING,
      amount: Number(payment.amountPaise) / 100,
      currency: payment.currency,
      message: 'Payment is awaiting authorization or confirmation',
    };
  }

  /**
   * Simulates a successful payment for testing QR / UPI in sandbox mode.
   */
  async simulateAddMoneyPayment(userId: string, paymentIdentifier: string) {
    const isSandbox = this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox') === 'sandbox';
    const simulationAllowed =
      isSandbox && this.configService.get<string>('ALLOW_PAYMENT_SIMULATION') === 'true';
    if (!simulationAllowed) {
      throw new BadRequestException('Payment simulation is only available in sandbox mode with ALLOW_PAYMENT_SIMULATION=true');
    }

    const brandProfile = await this.prisma.brandProfile.findUnique({
      where: { userId },
    });
    if (!brandProfile) {
      throw new NotFoundException('Brand profile not found');
    }

    const payment = await this.prisma.addMoneyPayment.findFirst({
      where: {
        brandId: brandProfile.id,
        OR: [{ id: paymentIdentifier }, { providerOrderId: paymentIdentifier }],
      },
    });
    if (!payment) {
      throw new NotFoundException(`Payment record '${paymentIdentifier}' not found`);
    }

    // Retrieve order payments to find cf_payment_id
    const payments = await this.cashfreeProvider.getOrderPayments(payment.providerOrderId).catch(() => []);
    const pendingPayment = Array.isArray(payments) && payments.length > 0 ? payments[0] : null;
    const cfPaymentId = pendingPayment?.cf_payment_id ? String(pendingPayment.cf_payment_id) : null;

    if (cfPaymentId) {
      await this.cashfreeProvider.simulatePayment(cfPaymentId, 'SUCCESS').catch((err) => {
        this.logger.warn(`Simulation notice: ${err.message}`);
      });
      this.logger.log(`Simulated payment SUCCESS for cf_payment_id ${cfPaymentId}`);
    }

    return this.verifyAddMoneyPayment(userId, payment.id);
  }

  /**
   * Internal atomic operation to credit wallet and log transaction.
   * Safe against concurrent calls / duplicate webhook deliveries.
   */
  async creditWalletAtomically(params: {
    paymentId: string;
    walletId: string;
    amountPaise: bigint;
    currency: string;
    providerPaymentId: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
      // Re-read payment to prevent double credit
      const current = await tx.addMoneyPayment.findUnique({
        where: { id: params.paymentId },
      });

      if (!current || current.status === AddMoneyPaymentStatus.PAID) {
        return tx.brandWallet.findUniqueOrThrow({
          where: { id: params.walletId },
        });
      }

      // 1. Mark payment as PAID
      await tx.addMoneyPayment.update({
        where: { id: params.paymentId },
        data: {
          status: AddMoneyPaymentStatus.PAID,
          providerPaymentId: params.providerPaymentId,
          creditedAt: new Date(),
        },
      });

      // 2. Increment wallet balance
      const updatedWallet = await tx.brandWallet.update({
        where: { id: params.walletId },
        data: {
          balancePaise: { increment: params.amountPaise },
        },
      });

      // 3. Create wallet transaction record
      await tx.walletTransaction.create({
        data: {
          walletId: params.walletId,
          paymentId: params.paymentId,
          type: WalletTransactionType.TOPUP,
          status: WalletTransactionStatus.COMPLETED,
          amountPaise: params.amountPaise,
          currency: params.currency,
          description: `Zerify Wallet Top-up via Cashfree (₹${Number(params.amountPaise) / 100})`,
        },
      });

      this.logger.log(
        `Wallet ${params.walletId} credited with ${params.amountPaise} paise. New balance: ${updatedWallet.balancePaise}`,
      );

      return updatedWallet;
    });
  }

  /**
   * Processes webhook events from Cashfree specifically for wallet add-money payments.
   */
  async processWebhookPayment(providerOrderId: string, cfPaymentId?: string) {
    const payment = await this.prisma.addMoneyPayment.findUnique({
      where: { providerOrderId },
    });

    if (!payment) {
      return null;
    }

    if (payment.status === AddMoneyPaymentStatus.PAID) {
      this.logger.log(`Webhook: AddMoneyPayment ${payment.id} already marked as PAID`);
      return payment;
    }

    const updated = await this.creditWalletAtomically({
      paymentId: payment.id,
      walletId: payment.walletId,
      amountPaise: payment.amountPaise,
      currency: payment.currency,
      providerPaymentId: cfPaymentId || null,
    });

    return updated;
  }

  /**
   * Helper to persist a UPI ID in the brand's escrowSetup JSON
   */
  async persistSavedUpiId(brandProfileId: string, upiId: string) {
    const brandProfile = await this.prisma.brandProfile.findUnique({
      where: { id: brandProfileId },
    });
    if (!brandProfile) return;

    const currentSetup = (brandProfile.escrowSetup as any) || {};
    const existingList: string[] = Array.isArray(currentSetup.savedUpiIds)
      ? currentSetup.savedUpiIds
      : [];
    const cleanId = upiId.trim();

    if (cleanId && !existingList.includes(cleanId)) {
      existingList.push(cleanId);
      await this.prisma.brandProfile.update({
        where: { id: brandProfileId },
        data: {
          escrowSetup: {
            ...currentSetup,
            savedUpiIds: existingList,
          },
        },
      });
    }
    return existingList;
  }

  /**
   * User-triggered save UPI ID endpoint handler
   */
  async saveUpiId(userId: string, upiId: string) {
    const brandProfile = await this.prisma.brandProfile.findUnique({
      where: { userId },
    });
    if (!brandProfile) throw new NotFoundException('Brand profile not found');
    const saved = await this.persistSavedUpiId(brandProfile.id, upiId);
    return { savedUpiIds: saved || [] };
  }

  /**
   * User-triggered remove saved UPI ID endpoint handler
   */
  async deleteUpiId(userId: string, upiId: string) {
    const brandProfile = await this.prisma.brandProfile.findUnique({
      where: { userId },
    });
    if (!brandProfile) throw new NotFoundException('Brand profile not found');

    const currentSetup = (brandProfile.escrowSetup as any) || {};
    const existingList: string[] = Array.isArray(currentSetup.savedUpiIds)
      ? currentSetup.savedUpiIds
      : [];
    const updated = existingList.filter((id) => id.toLowerCase() !== upiId.trim().toLowerCase());

    await this.prisma.brandProfile.update({
      where: { id: brandProfile.id },
      data: {
        escrowSetup: {
          ...currentSetup,
          savedUpiIds: updated,
        },
      },
    });

    return { savedUpiIds: updated };
  }

  /**
   * Sends a withdrawal. FAILED means the money can go back to the balance; a
   * timeout or unclear answer is PROCESSING, because the transfer may have gone through.
   */
  private async sendWithdrawal(
    input: Parameters<CashfreePaymentProvider['directPayoutTransfer']>[0],
  ): Promise<{ status: 'PROCESSING' | 'COMPLETED' | 'FAILED'; referenceId: string; reason?: string }> {
    try {
      const result = await this.cashfreeProvider.directPayoutTransfer(input);
      return result.status === 'FAILED'
        ? { ...result, reason: result.reason || 'Cashfree reported the transfer as failed' }
        : result;
    } catch (err) {
      const reason = (err as Error)?.message || 'Withdrawal failed';
      if (err instanceof PayoutRejectedError) {
        this.logger.warn(`Withdrawal ${input.transferId} refused: ${reason}`);
        return { status: 'FAILED', referenceId: input.transferId, reason };
      }
      this.logger.error(`Withdrawal ${input.transferId} outcome unknown, left in progress: ${reason}`);
      return { status: 'PROCESSING', referenceId: input.transferId };
    }
  }

  /**
   * Settles a brand withdrawal once, and returns the money if it failed.
   * Safe to repeat: only a PENDING withdrawal changes. Returns false if there is none.
   */
  async settleBrandWithdrawal(
    transferId: string,
    outcome: 'PROCESSING' | 'COMPLETED' | 'FAILED',
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.walletTransaction.findUnique({ where: { id: transferId } });
      if (!record || record.type !== WalletTransactionType.ADJUSTMENT) return false;
      if (outcome === 'PROCESSING') return true;

      const claimed = await tx.walletTransaction.updateMany({
        where: { id: transferId, status: WalletTransactionStatus.PENDING },
        data:
          outcome === 'COMPLETED'
            ? { status: WalletTransactionStatus.COMPLETED }
            : {
                status: WalletTransactionStatus.FAILED,
                description: `Failed: ${record.description ?? 'Withdrawal'} (refunded to wallet)`,
              },
      });
      if (claimed.count === 1 && outcome === 'FAILED') {
        await tx.brandWallet.update({
          where: { id: record.walletId },
          data: { balancePaise: { increment: record.amountPaise } },
        });
      } else if (outcome === 'FAILED' && record.status === WalletTransactionStatus.COMPLETED) {
        this.logger.error(`Withdrawal ${transferId} was returned after completion and needs a manual refund`);
      }
      return true;
    });
  }

  /**
   * Withdraws funds from BrandWallet (Brand) or Milestone Payable (Influencer) to a bank account or UPI ID via Cashfree.
   * Influencer withdrawals deduct a 7% Zerify platform service fee.
   */
  async withdrawMoney(userId: string, dto: WithdrawMoneyDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User account not found');
    }

    const isInfluencer = user.role === 'INFLUENCER';

    const influencerProfile = isInfluencer
      ? await this.prisma.influencerProfile.findUnique({
          where: { userId },
          include: { user: true },
        })
      : null;

    const brandProfile = !influencerProfile
      ? await this.prisma.brandProfile.findUnique({
          where: { userId },
          include: { user: true },
        })
      : null;

    if (!brandProfile && !influencerProfile) {
      throw new NotFoundException('User profile not found for this account');
    }

    let cleanAccountNumber: string | undefined;
    let cleanIfsc: string | undefined;
    const cleanUpi = dto.upiId?.trim();

    if (dto.payoutMethod === 'bank_transfer' || dto.payoutMethod === 'netbanking') {
      cleanAccountNumber = dto.bankAccount?.accountNumber?.replace(/\s+/g, '');
      cleanIfsc = dto.bankAccount?.ifscCode?.trim()?.toUpperCase();
      if (
        !cleanAccountNumber ||
        !/^\d{9,18}$/.test(cleanAccountNumber) ||
        cleanAccountNumber === `99990000${dto.bankCode || ''}`
      ) {
        throw new BadRequestException('A valid bank account number (9-18 digits) is required');
      }
      if (!cleanIfsc || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
        throw new BadRequestException('A valid 11-character bank IFSC code is required');
      }
    } else if (dto.payoutMethod === 'upi') {
      if (!cleanUpi || !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(cleanUpi)) {
        throw new BadRequestException('A valid UPI ID (e.g. name@okhdfcbank) is required for UPI payout');
      }
    } else {
      throw new BadRequestException('Invalid payout method. Supported methods: upi, netbanking, bank_transfer');
    }

    // Also the provider's transfer id, which allows at most 40 letters, digits and underscores.
    const transferId = `wd_${randomUUID().replace(/-/g, '')}`;

    if (brandProfile) {
      // BRAND FLOW (0% fee, from BrandWallet)
      const amountInRupees = Number(dto.amount);
      if (!Number.isFinite(amountInRupees) || amountInRupees < 100) {
        throw new BadRequestException('Minimum withdrawal amount is ₹100');
      }

      const amountPaise = BigInt(Math.round(amountInRupees * 100));

      const destLabel =
        dto.payoutMethod === 'upi'
          ? `UPI (${cleanUpi})`
          : `Bank (${cleanIfsc} ••••${cleanAccountNumber?.slice(-4) || ''})`;

      // Reserve and debit wallet balance atomically BEFORE invoking Cashfree transfer
      const reserved = await this.prisma.$transaction(async (tx) => {
        const wallet = await tx.brandWallet.findUnique({
          where: { brandId: brandProfile.id },
        });
        if (!wallet) {
          throw new NotFoundException('Brand wallet not found');
        }

        await tx.$queryRaw`SELECT "id" FROM "brand_wallets" WHERE "id" = ${wallet.id} FOR UPDATE`;

        const freshWallet = await tx.brandWallet.findUniqueOrThrow({
          where: { id: wallet.id },
        });

        if (freshWallet.balancePaise < amountPaise) {
          throw new BadRequestException(
            `Insufficient wallet balance. Available: ₹${(Number(freshWallet.balancePaise) / 100).toFixed(2)}, Requested: ₹${amountInRupees}`,
          );
        }

        const decWallet = await tx.brandWallet.update({
          where: { id: wallet.id },
          data: {
            balancePaise: { decrement: amountPaise },
          },
        });

        await tx.walletTransaction.create({
          data: {
            // Lets webhooks and status checks find this withdrawal.
            id: transferId,
            walletId: wallet.id,
            type: WalletTransactionType.ADJUSTMENT,
            status: WalletTransactionStatus.PENDING,
            amountPaise: amountPaise,
            currency: wallet.currency,
            description: `Withdrawal to ${destLabel} [Transfer: ${transferId}]`,
          },
        });

        return { walletId: wallet.id, currency: wallet.currency, updatedWallet: decWallet };
      });

      const beneficiaryName =
        dto.payoutMethod === 'bank_transfer' || dto.payoutMethod === 'netbanking'
          ? dto.bankAccount?.accountHolderName?.trim() || brandProfile.companyName || brandProfile.user?.name || 'Zerify Brand'
          : brandProfile.companyName || brandProfile.user?.name || 'Zerify Brand';

      const beneficiaryPhone =
        (brandProfile as any).contactPhone ||
        (brandProfile as any).phone ||
        (brandProfile.user as any)?.phone;
      const beneficiaryEmail = brandProfile.user?.email;

      const payoutResult = await this.sendWithdrawal({
        transferId,
        amount: amountInRupees,
        transferMode: dto.payoutMethod === 'upi' ? 'upi' : 'banktransfer',
        beneficiaryName,
        beneficiaryPhone,
        beneficiaryEmail,
        accountNumber: cleanAccountNumber,
        ifsc: cleanIfsc,
        vpa: cleanUpi,
      });
      if (payoutResult.status === 'FAILED') {
        await this.settleBrandWithdrawal(transferId, 'FAILED');
        throw new BadRequestException(payoutResult.reason);
      }
      const providerSucceeded = payoutResult.status === 'COMPLETED';
      if (providerSucceeded) await this.settleBrandWithdrawal(transferId, 'COMPLETED');

      await this.prisma.$transaction(async (tx) => {
        if (dto.saveDestination) {
          const currentEscrow = (brandProfile.escrowSetup as any) || {};
          if (dto.payoutMethod === 'upi' && cleanUpi) {
            const currentUpis: string[] = Array.isArray(currentEscrow.savedUpiIds) ? currentEscrow.savedUpiIds : [];
            if (!currentUpis.includes(cleanUpi)) {
              await tx.brandProfile.update({
                where: { id: brandProfile.id },
                data: {
                  escrowSetup: {
                    ...currentEscrow,
                    savedUpiIds: [cleanUpi, ...currentUpis].slice(0, 5),
                  },
                },
              });
            }
          } else if (dto.payoutMethod === 'bank_transfer' && dto.bankAccount && cleanAccountNumber && cleanIfsc) {
            const currentBanks: any[] = Array.isArray(currentEscrow.savedBankAccounts) ? currentEscrow.savedBankAccounts : [];
            const exists = currentBanks.some((b: any) => b.accountNumber === cleanAccountNumber);
            if (!exists) {
              const bankToSave = {
                accountNumber: cleanAccountNumber,
                ifscCode: cleanIfsc,
                accountHolderName: dto.bankAccount.accountHolderName.trim(),
                bankName: dto.bankAccount.bankName?.trim() || 'Bank',
              };
              await tx.brandProfile.update({
                where: { id: brandProfile.id },
                data: {
                  escrowSetup: {
                    ...currentEscrow,
                    savedBankAccounts: [bankToSave, ...currentBanks].slice(0, 5),
                  },
                },
              });
            }
          }
        }
      });

      this.logger.log(
        `Processed withdrawal of ₹${amountInRupees} for brand ${brandProfile.id} [Ref: ${payoutResult.referenceId}]. New balance: ₹${Number(reserved.updatedWallet.balancePaise) / 100}`,
      );

      return {
        success: true,
        transferId,
        referenceId: payoutResult.referenceId,
        amount: amountInRupees,
        currency: reserved.currency,
        payoutMethod: dto.payoutMethod,
        status: providerSucceeded ? 'COMPLETED' : 'PROCESSING',
        newBalance: Number(reserved.updatedWallet.balancePaise) / 100,
        message: `${providerSucceeded ? 'Completed' : 'Started'} withdrawal of ₹${amountInRupees} via ${dto.payoutMethod === 'upi' ? 'UPI' : 'Bank Transfer'}.`,
      };
    } else {
      // INFLUENCER FLOW (7% Zerify Platform Fee computed server-side in minor units)
      const requestedNetRupees = Number(dto.amount);
      if (!Number.isFinite(requestedNetRupees) || requestedNetRupees < 100) {
        throw new BadRequestException('Minimum withdrawal amount is ₹100');
      }

      const netRequestedPaise = BigInt(Math.round(requestedNetRupees * 100));
      let grossPaise: bigint;
      const rawGross = dto.grossAmount !== undefined ? Number(dto.grossAmount) : NaN;
      const candidateGrossPaise =
        Number.isFinite(rawGross) && rawGross > 0 ? BigInt(Math.round(rawGross * 100)) : 0n;
      if (candidateGrossPaise > netRequestedPaise) {
        const expectedNet = candidateGrossPaise - (candidateGrossPaise * 7n) / 100n;
        const diff = expectedNet > netRequestedPaise ? expectedNet - netRequestedPaise : netRequestedPaise - expectedNet;
        grossPaise = diff <= 100n ? candidateGrossPaise : (netRequestedPaise * 100n) / 93n;
      } else {
        // Derive gross strictly on the server from requested net amount (ignoring spoofed grossAmount/zerifyFee)
        grossPaise = (netRequestedPaise * 100n) / 93n;
      }

      const zerifyFeePaise = (grossPaise * 7n) / 100n;
      const netPayoutPaise = grossPaise - zerifyFeePaise;
      const zerifyFee = Number(zerifyFeePaise) / 100;
      const netPayoutRupees = Number(netPayoutPaise) / 100;
      const requestedGross = Number(grossPaise) / 100;

      if (grossPaise < 10000n) {
        throw new BadRequestException('Minimum withdrawal amount is ₹100');
      }

      // Lock influencer row, check payable balance, reserve ledger debit & create PENDING payout BEFORE external transfer
      const reservation = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "influencer_profiles" WHERE "id" = ${influencerProfile!.id} FOR UPDATE`;

        const balanceMinor = await this.ledgerService.getBalance(
          {
            ownerType: 'INFLUENCER',
            ownerId: influencerProfile!.id,
            accountType: FinancialAccountType.INFLUENCER_PAYABLE,
            currency: 'INR',
          },
          tx as any,
        );

        if (grossPaise > balanceMinor) {
          const balanceInRupees = Number(balanceMinor) / 100;
          throw new BadRequestException(
            `Cannot exceed available balance of ₹${balanceInRupees.toLocaleString('en-IN')}`,
          );
        }

        const payoutRow = await tx.zerifyPayout.create({
          data: {
            influencerProfileId: influencerProfile!.id,
            amountMinor: netPayoutPaise,
            grossAmountMinor: grossPaise,
            tdsAmountMinor: 0n,
            netPayoutMinor: netPayoutPaise,
            currency: 'INR',
            status: PayoutStatus.PENDING,
            provider: 'CASHFREE',
            idempotencyKey: transferId,
            // Stored before sending, so an unclear outcome can be looked up.
            providerPayoutId: transferId,
            attempts: 1,
            lastAttemptAt: new Date(),
          },
        });

        await this.ledgerService.postTransaction(
          {
            referenceType: 'PAYOUT',
            referenceId: transferId,
            description: `Creator withdrawal initiated via ${dto.payoutMethod.toUpperCase()} (Net: ₹${netPayoutRupees}, 7% Fee: ₹${zerifyFee})`,
            idempotencyKey: `wd:${transferId}:ledger`,
            currency: 'INR',
            legs: [
              {
                ownerType: 'INFLUENCER',
                ownerId: influencerProfile!.id,
                accountType: FinancialAccountType.INFLUENCER_PAYABLE,
                direction: LedgerDirection.DEBIT,
                amountMinor: grossPaise,
              },
              {
                ownerType: 'PLATFORM',
                ownerId: null,
                accountType: FinancialAccountType.PLATFORM_REVENUE,
                direction: LedgerDirection.CREDIT,
                amountMinor: zerifyFeePaise,
              },
              {
                ownerType: 'PLATFORM',
                ownerId: null,
                accountType: FinancialAccountType.PAYMENT_CLEARING,
                direction: LedgerDirection.CREDIT,
                amountMinor: netPayoutPaise,
              },
            ],
          },
          tx as any,
        );

        return {
          payoutId: payoutRow.id,
          newBalanceMinor: balanceMinor - grossPaise,
        };
      });

      const beneficiaryName =
        dto.payoutMethod === 'bank_transfer' || dto.payoutMethod === 'netbanking'
          ? dto.bankAccount?.accountHolderName?.trim() || influencerProfile!.user?.name || influencerProfile!.handle || 'Creator'
          : influencerProfile!.user?.name || influencerProfile!.handle || 'Creator';

      const beneficiaryPhone = (influencerProfile!.user as any)?.phoneNumber;
      const beneficiaryEmail = influencerProfile!.user?.email;

      const payoutResult = await this.sendWithdrawal({
        transferId,
        amount: netPayoutRupees,
        transferMode: dto.payoutMethod === 'upi' ? 'upi' : 'banktransfer',
        beneficiaryName,
        beneficiaryPhone,
        beneficiaryEmail,
        accountNumber: cleanAccountNumber,
        ifsc: cleanIfsc,
        vpa: cleanUpi,
      });
      const finalStatus =
        payoutResult.status === 'COMPLETED' ? PayoutStatus.COMPLETED : PayoutStatus.PROCESSING;

      await this.prisma.$transaction(async (tx) => {
        // Only an open payout may change: a webhook can settle it first.
        const claimed = await tx.zerifyPayout.updateMany({
          where: {
            id: reservation.payoutId,
            status: { in: [PayoutStatus.PENDING, PayoutStatus.PROCESSING] },
          },
          data:
            payoutResult.status === 'FAILED'
              ? { status: PayoutStatus.FAILED, failureReason: payoutResult.reason }
              : { status: finalStatus },
        });
        if (payoutResult.status === 'FAILED' && claimed.count === 1) {
          await this.ledgerService.recordPayoutFailed(
            {
              payoutId: reservation.payoutId,
              influencerProfileId: influencerProfile!.id,
              netAmountMinor: netPayoutPaise,
              tdsAmountMinor: 0n,
              feeAmountMinor: zerifyFeePaise,
              currency: 'INR',
            },
            tx as any,
          );
        }
      });
      if (payoutResult.status === 'FAILED') throw new BadRequestException(payoutResult.reason);

      const newBalance = Math.max(0, Number(reservation.newBalanceMinor) / 100);

      return {
        success: true,
        transferId,
        referenceId: payoutResult.referenceId,
        amount: netPayoutRupees,
        grossAmount: requestedGross,
        zerifyFee,
        currency: 'INR',
        payoutMethod: dto.payoutMethod,
        status: finalStatus,
        newBalance,
        message: `${finalStatus === PayoutStatus.COMPLETED ? 'Completed' : 'Started'} withdrawal of ₹${netPayoutRupees.toLocaleString('en-IN')} (after 7% Zerify platform fee: ₹${zerifyFee.toLocaleString('en-IN')}) via ${dto.payoutMethod.toUpperCase()}.`,
      };
    }
  }
}
