import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Header } from '../../src/components';
import { colors, radius, spacing, typography } from '../../src/theme';

type TabType = 'all' | 'local' | 'international';

interface PaymentMethod {
  id: string;
  category: 'local' | 'international';
  icon: string;
  title: string;
  accountLabel: string;
  accountValue: string;
  accountHolder: string;
  networkOrDetails?: string;
  actionType: 'copy' | 'link' | 'dial';
  actionUrl?: string;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  // Local (Ethiopia)
  {
    id: 'telebirr',
    category: 'local',
    icon: '📱',
    title: 'Telebirr (Ethio Telecom)',
    accountLabel: 'Mobile Number',
    accountValue: '+251 928166955',
    accountHolder: 'Zewotr Lamesginew',
    networkOrDetails: 'Direct Telebirr app transfer or dial *127#',
    actionType: 'copy',
  },
  {
    id: 'cbe',
    category: 'local',
    icon: '🏦',
    title: 'Commercial Bank of Ethiopia (CBE)',
    accountLabel: 'Account Number',
    accountValue: '1000363165487',
    accountHolder: 'Zewotr Lamesginew',
    networkOrDetails: 'CBE Mobile Banking / CBE Birr / Branch deposit',
    actionType: 'copy',
  },
  {
    id: 'abyssinia',
    category: 'local',
    icon: '🏛️',
    title: 'Bank of Abyssinia',
    accountLabel: 'Account Number',
    accountValue: '140098108',
    accountHolder: 'Zewotr Lamesginew',
    networkOrDetails: 'Bank of Abyssinia mobile app / online transfer',
    actionType: 'copy',
  },
  {
    id: 'jami',
    category: 'local',
    icon: '⚡',
    title: 'Jami / Awash Bank / Other Banks',
    accountLabel: 'Phone / Account',
    accountValue: '+251 928166955',
    accountHolder: 'Zewotr Lamesginew',
    networkOrDetails: 'Inter-bank mobile wallet and instant transfers',
    actionType: 'copy',
  },
  // International
  {
    id: 'buymeacoffee',
    category: 'international',
    icon: '☕',
    title: 'Buy Me a Coffee',
    accountLabel: 'Page Link',
    accountValue: 'https://buymeacoffee.com/zewotr',
    accountHolder: 'Zewotr (@Zewotr)',
    networkOrDetails: 'Credit Card, Debit Card, Apple Pay, Google Pay',
    actionType: 'link',
    actionUrl: 'https://buymeacoffee.com/zewotr',
  },
  {
    id: 'bybit',
    category: 'international',
    icon: '🟡',
    title: 'Bybit (Internal UID)',
    accountLabel: 'Bybit UID',
    accountValue: '18942371',
    accountHolder: 'Zewotr',
    networkOrDetails: 'Zero-fee internal Bybit account transfer',
    actionType: 'copy',
  },
  {
    id: 'crypto-usdt-trc20',
    category: 'international',
    icon: '🪙',
    title: 'USDT (TRC-20)',
    accountLabel: 'Wallet Address (TRON)',
    accountValue: 'TYm2h65dJk9wKqF2h4nLtZ8QvX1mBpC7eA',
    accountHolder: 'Zewotr Lamesginew',
    networkOrDetails: 'TRON TRC-20 Network (Lowest transaction fees)',
    actionType: 'copy',
  },
  {
    id: 'crypto-usdt-bep20',
    category: 'international',
    icon: '🌐',
    title: 'USDT (BEP-20 / BNB Chain)',
    accountLabel: 'Wallet Address (BSC)',
    accountValue: '0x71C28B7815B708Ac30F150035A0738dF2A5e7A8F',
    accountHolder: 'Zewotr Lamesginew',
    networkOrDetails: 'Binance Smart Chain (BEP-20)',
    actionType: 'copy',
  },
  {
    id: 'crypto-btc',
    category: 'international',
    icon: '₿',
    title: 'Bitcoin (BTC)',
    accountLabel: 'Native SegWit Address',
    accountValue: 'bc1q7x9w2d4f8z3m5k6y1v0n4p8s2e6t7l9u3c5a8',
    accountHolder: 'Zewotr Lamesginew',
    networkOrDetails: 'Bitcoin Network',
    actionType: 'copy',
  },
];

export default function DonateScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredMethods = PAYMENT_METHODS.filter((m) => {
    if (activeTab === 'all') return true;
    return m.category === activeTab;
  });

  const handleAction = async (method: PaymentMethod) => {
    if (method.actionType === 'link' && method.actionUrl) {
      Linking.openURL(method.actionUrl).catch(() => {
        Alert.alert('Error', `Could not open link: ${method.actionUrl}`);
      });
      return;
    }

    setCopiedId(method.id);
    try {
      await Share.share({
        title: method.title,
        message: `${method.title}\n${method.accountLabel}: ${method.accountValue}\nBeneficiary: ${method.accountHolder}\n${method.networkOrDetails || ''}`,
      });
    } catch {
      Alert.alert(
        'Payment Details',
        `${method.title}\n\n${method.accountLabel}: ${method.accountValue}\nBeneficiary: ${method.accountHolder}\n\nAccount detail ready for transfer!`,
        [{ text: 'OK', onPress: () => setCopiedId(null) }]
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Buy Me a Coffee" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Intro Banner */}
        <Card variant="dark" style={styles.bannerCard}>
          <Text style={styles.bannerEmoji}>☕ ✨</Text>
          <Text style={styles.bannerTitle}>Support RealGuard Movies</Text>
          <Text style={styles.bannerSubtitle}>
            RealGuard is 100% offline, free, and ad-free. If it helps you enjoy cinema
            intentionally without screen exhaustion, consider supporting the developer!
          </Text>
        </Card>

        {/* Tab Filter */}
        <View style={styles.tabContainer}>
          <Pressable
            onPress={() => setActiveTab('all')}
            style={[styles.tabButton, activeTab === 'all' && styles.tabButtonActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'all' }}
          >
            <Text
              style={[
                styles.tabButtonText,
                activeTab === 'all' && styles.tabButtonTextActive,
              ]}
            >
              All Options ({PAYMENT_METHODS.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('local')}
            style={[styles.tabButton, activeTab === 'local' && styles.tabButtonActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'local' }}
          >
            <Text
              style={[
                styles.tabButtonText,
                activeTab === 'local' && styles.tabButtonTextActive,
              ]}
            >
              🇪🇹 Local (Ethiopia)
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('international')}
            style={[
              styles.tabButton,
              activeTab === 'international' && styles.tabButtonActive,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'international' }}
          >
            <Text
              style={[
                styles.tabButtonText,
                activeTab === 'international' && styles.tabButtonTextActive,
              ]}
            >
              🌍 International
            </Text>
          </Pressable>
        </View>

        {/* List of Payment Methods */}
        {filteredMethods.map((method) => {
          const isCopied = copiedId === method.id;

          return (
            <Card key={method.id} variant="paper" style={styles.methodCard}>
              <View style={styles.methodHeader}>
                <View style={styles.methodIconBox}>
                  <Text style={styles.methodIcon}>{method.icon}</Text>
                </View>
                <View style={styles.methodTitleBox}>
                  <Text style={styles.methodTitle}>{method.title}</Text>
                  {method.networkOrDetails && (
                    <Text style={styles.methodDetails}>{method.networkOrDetails}</Text>
                  )}
                </View>
              </View>

              <View style={styles.accountBox}>
                <View style={styles.accountRow}>
                  <Text style={styles.accountLabel}>{method.accountLabel}:</Text>
                  <Text selectable style={styles.accountValue}>
                    {method.accountValue}
                  </Text>
                </View>
                <View style={styles.accountRow}>
                  <Text style={styles.accountLabel}>Beneficiary:</Text>
                  <Text style={styles.accountHolder}>{method.accountHolder}</Text>
                </View>
              </View>

              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => handleAction(method)}
                  style={[
                    styles.actionButton,
                    isCopied && styles.actionButtonCopied,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${
                    method.actionType === 'link' ? 'Open' : 'Copy'
                  } ${method.title}`}
                >
                  <Text style={styles.actionButtonText}>
                    {method.actionType === 'link'
                      ? 'Open Link ↗'
                      : isCopied
                      ? '✓ Copied Details'
                      : 'Copy Account / Details'}
                  </Text>
                </Pressable>

                {method.id === 'telebirr' && (
                  <Pressable
                    onPress={() => Linking.openURL('tel:*127#')}
                    style={styles.ussdButton}
                    accessibilityRole="button"
                    accessibilityLabel="Dial Telebirr USSD *127#"
                  >
                    <Text style={styles.ussdButtonText}>Dial *127# 📞</Text>
                  </Pressable>
                )}
              </View>
            </Card>
          );
        })}

        {/* Closing Note */}
        <Card variant="soft" style={styles.closingCard}>
          <Text style={styles.closingTitle}>Thank You for Your Support! 🙏</Text>
          <Text style={styles.closingText}>
            Every contribution directly supports serverless architecture, feature
            enhancements, and future open-source tools created by Zewotr Lamesginew.
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  bannerCard: {
    padding: spacing.xl,
    marginBottom: spacing.lg,
    alignItems: 'center',
    backgroundColor: '#0f241a',
    borderWidth: 1,
    borderColor: '#1d4231',
  },
  bannerEmoji: {
    fontSize: 36,
    marginBottom: spacing.sm,
  },
  bannerTitle: {
    fontSize: 22,
    fontWeight: typography.weights.black,
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  bannerSubtitle: {
    fontSize: typography.sizes.small,
    color: '#a3c2b2',
    textAlign: 'center',
    lineHeight: 18,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    padding: spacing.xs,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  tabButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    minHeight: 40,
  },
  tabButtonActive: {
    backgroundColor: colors.green,
  },
  tabButtonText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.muted,
  },
  tabButtonTextActive: {
    color: '#ffffff',
  },
  methodCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  methodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  methodIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  methodIcon: {
    fontSize: 22,
  },
  methodTitleBox: {
    flex: 1,
  },
  methodTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.black,
    color: colors.ink,
  },
  methodDetails: {
    fontSize: typography.sizes.micro + 1,
    color: colors.muted,
    marginTop: 2,
  },
  accountBox: {
    backgroundColor: colors.paperSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  accountRow: {
    marginBottom: spacing.xs,
  },
  accountLabel: {
    fontSize: typography.sizes.micro,
    color: colors.muted,
    fontWeight: typography.weights.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  accountValue: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    marginTop: 2,
    letterSpacing: 0.5,
  },
  accountHolder: {
    fontSize: typography.sizes.small,
    color: colors.ink,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    backgroundColor: colors.green,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  actionButtonCopied: {
    backgroundColor: colors.greenDark,
  },
  actionButtonText: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: '#ffffff',
  },
  ussdButton: {
    backgroundColor: colors.paperHover,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineDark,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  ussdButtonText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  closingCard: {
    padding: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    alignItems: 'center',
  },
  closingTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
    marginBottom: spacing.xs,
  },
  closingText: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
});

