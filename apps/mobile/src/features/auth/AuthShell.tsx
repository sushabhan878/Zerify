import React from 'react';
import { ArrowLeft } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/features/shell/Logo';
import { space, useTheme } from '@/theme';
import { Badge, Card, GridBackground, Headline, IconButton, KeyboardArea, Row, Stack, Text } from '@/ui';

interface AuthShellProps {
  badge: string;
  title: string;
  highlight: string;
  subtitle: string;
  onBack?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthShell({ badge, title, highlight, subtitle, onBack, children, footer }: AuthShellProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <GridBackground />
      <KeyboardArea>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xxl, gap: space.xl }}>
          <Row justify="space-between" style={{ height: 44 }}>
            <View style={{ width: 44 }}>{onBack ? <IconButton icon={ArrowLeft} label="Go back" onPress={onBack} color={colors.text} /> : null}</View>
            <Logo />
            <View style={{ width: 44 }} />
          </Row>
          <Card padding={space.xl} gap={space.xl} style={{ borderRadius: 24 }}>
            <Stack gap={10} style={{ alignItems: 'center' }}>
              <Badge tone="purple" style={{ alignSelf: 'center' }}>{badge}</Badge>
              <Headline highlight={highlight}>{title}</Headline>
              <Text size={13} color="muted" align="center">{subtitle}</Text>
            </Stack>
            {children}
          </Card>
          {footer}
        </ScrollView>
      </KeyboardArea>
    </View>
  );
}
