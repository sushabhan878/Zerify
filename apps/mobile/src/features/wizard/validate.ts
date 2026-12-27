import { blank, type Form } from './form';

const covers = (total: unknown, fee: unknown) => blank(fee) || Number(total) >= Number(fee);

function budgetProblem(form: Form): string {
  const { budgetPaymentModel: model, budgetTotalAmount: total, budgetMinPerInfluencer: fee, budgetMaxPerInfluencer: cap, freeProductValue: value } = form;
  const needsFee = model === 'FIXED' || model === 'HYBRID';
  if (!model) return 'Choose how creators are paid.';
  if (needsFee && !(Number(fee) > 0)) return 'Enter the fee for each creator.';
  if ((model === 'BARTER' || model === 'HYBRID') && !(Number(value) > 0)) return 'Enter the value of the product you send.';
  if (model !== 'BARTER' && !(Number(total) > 0)) return 'Enter the total budget.';
  if (model !== 'BARTER' && !covers(total, needsFee ? fee : cap)) return 'The total budget must cover at least one creator.';
  if (model === 'PERFORMANCE_BASED' && !blank(fee) && !covers(cap || total, fee)) return 'The highest payout must be at least the base fee.';
  return '';
}

function dateProblem(form: Form): string {
  const { applicationDeadline: apply, startDate: start, endDate: end } = form;
  if (apply && start && start <= apply) return 'The start date must be after the application deadline.';
  if (end && (start || apply) && end <= (start || apply)) return 'The end date must be after the start date.';
  return '';
}

/** What is missing on a step, or an empty string. `takenTitles` are the brand's other campaigns, in lower case. */
export function stepProblem(step: number, form: Form, takenTitles: string[] = []): string {
  const title = form.title.trim();
  switch (step) {
    case 0:
      if (!title) return 'Give the campaign a name.';
      if (takenTitles.includes(title.toLowerCase())) return `You already have a campaign named “${title}”.`;
      if (blank(form.industry)) return 'Choose an industry.';
      if (!form.objective.length) return 'Choose at least one goal.';
      return blank(form.description) ? 'Write a short description.' : dateProblem(form);
    case 1:
      if (blank(form.productType)) return 'Choose what you are promoting.';
      if (blank(form.productName)) return 'Enter the product or service name.';
      return form.hasFreeProduct && !(Number(form.freeProductValue) > 0) ? 'Enter the value of the free product.' : '';
    case 2:
      return form.platforms.length ? '' : 'Choose at least one platform.';
    case 3:
      if (!form.deliverables.length) return 'Add at least one deliverable.';
      if (form.deliverables.some((item: Form) => blank(item.type))) return 'Choose a content type for every deliverable.';
      if (form.deliverables.some((item: Form) => !(Number(item.quantity) >= 1 && Number(item.quantity) <= 100))) return 'Quantities must be between 1 and 100.';
      return form.deliverables.some((item: Form) => item.dueDate && item.publicationDeadline && item.publicationDeadline < item.dueDate) ? 'A post cannot be due before its draft.' : '';
    case 4:
      return budgetProblem(form);
    case 5:
      if (!(Number(form.targetParticipants) >= 1)) return 'Enter how many creators you want to hire.';
      return !blank(form.maxParticipants) && Number(form.maxParticipants) < Number(form.targetParticipants) ? 'The maximum cannot be lower than the number you want to hire.' : '';
    default:
      return '';
  }
}

/** The first step with a problem, or -1 when everything is ready to publish. */
export const firstProblem = (form: Form, takenTitles?: string[]) => [0, 1, 2, 3, 4, 5].findIndex((step) => stepProblem(step, form, takenTitles));
