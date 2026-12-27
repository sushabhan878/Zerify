import React, { useState } from 'react';
import { Package, Plus, Trash2 } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BRAND_INDUSTRIES } from '@/constants/industries';
import { ImageField } from '@/features/shared/ImageField';
import { useOnOpen } from '@/hooks/useSheetState';
import { messageOf } from '@/services/api';
import { ProfileService, type BrandProduct } from '@/services/profile.service';
import { space } from '@/theme';
import { Avatar, Button, Card, EmptyState, IconButton, Input, LinkRow, Notice, Row, Select, Sheet, Stack, Text, useConfirm, useToast } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { normalizeWebsite } from '@/utils/text';

const EMPTY = { name: '', imageUrl: '', productUrl: '', category: '', price: '', description: '' };
const refreshKeys = [['brand-profile'], ['profile-summary']];

function ProductSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState('');
  const [uploading, setUploading] = useState(false);
  useOnOpen(open, () => { setForm(EMPTY); setProblem(''); });
  const set = (patch: Partial<typeof EMPTY>) => { setProblem(''); setForm({ ...form, ...patch }); };
  const add = useMutation({
    mutationFn: () => ProfileService.addProduct({ ...form, name: form.name.trim(), productUrl: form.productUrl.trim() ? normalizeWebsite(form.productUrl) : '' }),
    onSuccess: () => { toast.success('Product added'); onClose(); },
    onError: (error) => setProblem(messageOf(error)),
    onSettled: () => Promise.all(refreshKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
  const submit = () => {
    const issue = uploading ? 'Wait for the picture to finish uploading.' : !form.name.trim() ? 'Enter the product name.' : form.productUrl.trim() && !normalizeWebsite(form.productUrl) ? 'Enter a full web address for the product.' : '';
    setProblem(issue);
    if (!issue) add.mutate();
  };
  return (
    <Sheet open={open} onClose={onClose} locked={add.isPending} tall title="Add a product" subtitle="Creators see it when they look at your brand" footer={<Button flex size="lg" icon={Plus} title="Add product" loading={add.isPending} onPress={submit} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      <Input label="Product name" required value={form.name} onChangeText={(name) => set({ name })} />
      <ImageField label="Picture" value={form.imageUrl} onChange={(imageUrl) => set({ imageUrl })} onBusy={setUploading} />
      <Select label="Category" options={BRAND_INDUSTRIES} value={form.category} placeholder="Choose a category" onChange={(category) => set({ category })} />
      <Input label="Price" prefix="₹" keyboardType="number-pad" value={form.price} onChangeText={(text) => set({ price: text.replace(/\D/g, '').slice(0, 9) })} />
      <Input label="Product page" keyboardType="url" autoCapitalize="none" autoCorrect={false} value={form.productUrl} onChangeText={(productUrl) => set({ productUrl })} placeholder="https://acmebrand.com/product" />
      <Input label="Description" multiline value={form.description} onChangeText={(description) => set({ description })} />
    </Sheet>
  );
}

export function ProductsTab({ products }: { products: BrandProduct[] }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: (id: string) => ProfileService.removeProduct(id),
    onSuccess: () => toast.success('Product removed'),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => Promise.all(refreshKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
  const ask = async (product: BrandProduct) => { if (await confirm({ title: 'Remove this product?', message: `“${product.name}” is deleted from your profile.`, confirmLabel: 'Remove', danger: true })) remove.mutate(product.id); };
  return (
    <>
      {products.length ? products.map((product) => (
        <Card key={product.id}>
          <Row gap={space.md} align="flex-start">
            <Avatar uri={product.imageUrl} name={product.name} size={56} square />
            <Stack gap={3} style={{ flex: 1, minWidth: 0 }}>
              <Text size={15} weight="extrabold" lines={2}>{product.name}</Text>
              {product.category ? <Text size={12.5} color="muted" lines={1}>{product.category}</Text> : null}
              {product.price ? <Text size={14} weight="bold">{/^\d+(\.\d+)?$/.test(product.price) ? formatCurrency(product.price, 'INR') : product.price}</Text> : null}
            </Stack>
            <IconButton icon={Trash2} label={`Remove ${product.name}`} tone="rose" disabled={remove.isPending} onPress={() => void ask(product)} />
          </Row>
          {product.description ? <Text size={13} color="secondary" lines={4}>{product.description}</Text> : null}
          {product.productUrl ? <LinkRow url={product.productUrl} label="Open product page" /> : null}
        </Card>
      )) : <EmptyState icon={Package} title="No products yet" message="Add what you sell, so creators know what they would be talking about." />}
      <Button size="lg" icon={Plus} title="Add a product" onPress={() => setOpen(true)} />
      <ProductSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
