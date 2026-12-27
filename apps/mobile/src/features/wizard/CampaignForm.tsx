import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Rocket, Save } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { router, Stack as Navigator } from 'expo-router';
import { BackHandler, Pressable, View, type ScrollView } from 'react-native';
import { messageOf } from '@/services/api';
import { CampaignService, type CampaignItem } from '@/services/campaign.service';
import { space, useTheme } from '@/theme';
import { BottomBar, Button, CONTENT_MAX_WIDTH, Notice, Row, Screen, StackHeader, Text, useConfirm, useToast } from '@/ui';
import { useBrandRefresh } from '../manage/brandData';
import { BasicsStep, ProductStep } from './BasicSteps';
import { BudgetStep } from './BudgetStep';
import { CreatorStep } from './CreatorStep';
import { DeliverableStep } from './DeliverableStep';
import { PlacesStep, ReviewStep } from './FinalSteps';
import { NEW_CAMPAIGN, STEPS, createSaver, formOf, type Form } from './form';
import { firstProblem, stepProblem } from './validate';

const LAST = STEPS.length - 1;
const PAGES = [BasicsStep, ProductStep, CreatorStep, DeliverableStep, BudgetStep, PlacesStep];

/** Creates a campaign, or edits `campaign`. Drafts can be saved at any step as long as they have a name. */
export function CampaignForm({ campaign, titles }: { campaign?: CampaignItem; titles: string[] }) {
  const { colors, tones } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const refresh = useBrandRefresh();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [initial] = useState<Form>(() => (campaign ? formOf(campaign) : NEW_CAMPAIGN));
  const [saver] = useState(() => createSaver(CampaignService, campaign && { campaign, form: initial }));
  const [form, setForm] = useState<Form>(initial);
  const [saved, setSaved] = useState<Form>(initial);
  const [step, setStep] = useState(0);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const live = !!campaign && campaign.status !== 'DRAFT';
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const taken = titles.filter((title) => title !== saved.title.trim().toLowerCase());

  const go = (next: number) => { setProblem(''); setStep(next); scroll.current?.scrollTo({ y: 0, animated: false }); };
  const fail = (text: string) => { setProblem(text); scroll.current?.scrollTo({ y: 0, animated: true }); };
  const set = (patch: Form) => { setProblem(''); setForm((current) => ({ ...current, ...patch })); };

  const save = useMutation({
    mutationFn: async (publish: boolean) => {
      const result = await saver.save(form);
      setSaved(form);
      if (publish) await CampaignService.publishCampaign(result.id);
      return { id: result.id, publish };
    },
    onSuccess: ({ id, publish }) => {
      toast.success(publish ? 'Your campaign is live. Creators can apply now.' : live ? 'Changes saved. Applicants and collaborators are being told.' : 'Draft saved');
      if (campaign) router.back(); else router.replace(`/manage/${id}`);
    },
    onError: (error, publish) => fail(publish && saver.title ? `${messageOf(error).replace(/\.?$/, '.')} Your draft is saved, so you can try again.` : messageOf(error)),
    onSettled: () => refresh(),
  });
  const working = save.isPending || busy;

  const next = () => { const issue = stepProblem(step, form, taken); if (issue) fail(issue); else go(step + 1); };
  const saveDraft = () => {
    const issue = !form.title.trim() ? 'Give the campaign a name first.' : live ? stepProblem(Math.max(0, firstProblem(form, taken)), form, taken) : '';
    if (issue) { go(live ? Math.max(0, firstProblem(form, taken)) : 0); return fail(issue); }
    save.mutate(false);
  };
  const finish = () => {
    const first = firstProblem(form, taken);
    if (first >= 0) { const issue = stepProblem(first, form, taken); go(first); return fail(issue); }
    save.mutate(!live);
  };
  const leave = async () => {
    if (save.isPending) return;
    if (!dirty || (await confirm({ title: 'Leave without saving?', message: 'Your latest changes will be lost.', confirmLabel: 'Leave', cancelLabel: 'Keep editing', danger: true }))) { if (router.canGoBack()) router.back(); else router.replace('/campaigns'); }
  };
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => { if (step > 0) go(step - 1); else void leave(); return true; });
    return () => handler.remove();
  });

  const Page = PAGES[step];
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Navigator.Screen options={{ gestureEnabled: false }} />
      <StackHeader title={campaign ? 'Edit campaign' : 'New campaign'} subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`} onBack={() => void leave()} right={live ? undefined : <Button size="sm" variant="soft" icon={Save} title="Save draft" disabled={working || !dirty} loading={save.isPending && !save.variables} onPress={saveDraft} />} />
      <View style={{ backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <Row gap={5} style={{ width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg, paddingVertical: 4 }}>
          {STEPS.map((name, index) => (
            <Pressable key={name} accessibilityRole="button" accessibilityLabel={`Step ${index + 1}, ${name}`} accessibilityState={{ selected: index === step }} disabled={save.isPending} onPress={() => go(index)} style={{ flex: 1, height: 24, justifyContent: 'center' }}>
              <View style={{ height: 5, borderRadius: 3, backgroundColor: index === step ? colors.accent : index < step ? tones.purple.border : colors.border }} />
            </Pressable>
          ))}
        </Row>
      </View>
      <Screen scrollRef={scroll} footer={
        <BottomBar>
          {step > 0 ? <Button flex size="lg" variant="outline" title="Back" disabled={save.isPending} onPress={() => go(step - 1)} /> : null}
          {step < LAST ? <Button flex size="lg" title="Continue" iconRight={ArrowRight} disabled={working} onPress={next} /> : <Button flex size="lg" icon={live ? Check : Rocket} title={live ? 'Save changes' : 'Publish'} loading={save.isPending && (live || !!save.variables)} disabled={working || (live && !dirty)} onPress={finish} />}
        </BottomBar>
      }>
        <Text size={22} weight="extrabold" accessibilityRole="header">{['Campaign basics', 'What you promote', 'Who you want', 'What they create', 'Payment and budget', 'Places and references', 'Check and publish'][step]}</Text>
        {problem ? <Notice tone="rose">{problem}</Notice> : null}
        {live && step === 0 ? <Notice tone="amber">Everyone who applied or joined is told about changes. Terms that creators already accepted stay the same.</Notice> : null}
        {Page ? <Page form={form} set={set} onBusy={setBusy} /> : <ReviewStep form={form} takenTitles={taken} onEdit={go} />}
      </Screen>
    </View>
  );
}
