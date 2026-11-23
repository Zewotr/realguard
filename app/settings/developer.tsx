import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Header } from '../../src/components';
import { colors, radius, spacing, typography } from '../../src/theme';

interface GitHubProfile {
  name: string;
  login: string;
  avatar_url: string;
  bio: string;
  location: string;
  public_repos: number;
  followers: number;
  html_url: string;
}

const DEFAULT_PROFILE: GitHubProfile = {
  name: 'Zewotr Lamesginew',
  login: 'Zewotr',
  avatar_url: 'https://github.com/Zewotr.png',
  bio: 'Full-Stack Software Engineer & Systems Architect building fintech platforms, payment APIs, developer tools, and intentional offline apps.',
  location: 'Addis Ababa, Ethiopia',
  public_repos: 18,
  followers: 42,
  html_url: 'https://github.com/Zewotr',
};

const FEATURED_PROJECTS = [
  {
    title: 'RealGuard Movies',
    tag: 'Active Project',
    description:
      'Intentional-viewing offline Android media player with hardware watchdog, zero-storage pointers, and sequential discipline unlocking.',
  },
  {
    title: 'LendSwift',
    tag: 'Fintech',
    description:
      'Production-grade fintech loan engine featuring real-time eligibility scoring, multi-step encrypted autosave, and enterprise record sync.',
  },
  {
    title: 'YunMall',
    tag: 'E-Commerce',
    description:
      'Modern, scalable digital marketplace with integrated checkout flows and low-latency product search.',
  },
  {
    title: 'Medcare & Siraye',
    tag: 'Platform & Systems',
    description:
      'Digital healthcare and talent workflow platforms designed for robust reliability and accessible user experiences.',
  },
];

const TECH_STACK = [
  'React Native',
  'TypeScript',
  'React / Next.js',
  'Node.js',
  'Django / Python',
  'PostgreSQL',
  'SQLite',
  'Docker',
];

export default function DeveloperScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<GitHubProfile>(DEFAULT_PROFILE);
  const [loading, setLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function fetchGitHubData() {
      setLoading(true);
      try {
        const res = await fetch('https://api.github.com/users/Zewotr');
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setProfile({
              name: data.name || DEFAULT_PROFILE.name,
              login: data.login || DEFAULT_PROFILE.login,
              avatar_url: data.avatar_url || DEFAULT_PROFILE.avatar_url,
              bio: data.bio || DEFAULT_PROFILE.bio,
              location: data.location || DEFAULT_PROFILE.location,
              public_repos: data.public_repos ?? DEFAULT_PROFILE.public_repos,
              followers: data.followers ?? DEFAULT_PROFILE.followers,
              html_url: data.html_url || DEFAULT_PROFILE.html_url,
            });
            setIsLive(true);
          }
        }
      } catch (err) {
        // Fall back gracefully to curated offline profile
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchGitHubData();

    return () => {
      isMounted = false;
    };
  }, []);

  const openGitHub = () => {
    Linking.openURL(profile.html_url).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Developer Profile" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <Card variant="paper" style={styles.profileCard}>
          <View style={styles.headerRow}>
            <Image
              source={{ uri: profile.avatar_url }}
              style={styles.avatar}
              defaultSource={require('../../assets/icon.png')}
            />
            <View style={styles.headerInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{profile.name}</Text>
                {isLive && (
                  <View style={styles.liveBadge}>
                    <Text style={styles.liveBadgeText}>Live GitHub</Text>
                  </View>
                )}
              </View>
              <Text style={styles.handle}>@{profile.login}</Text>
              <Text style={styles.location}>📍 {profile.location}</Text>
            </View>
          </View>

          <Text style={styles.bio}>{profile.bio}</Text>

          {/* Quick Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{profile.public_repos}</Text>
              <Text style={styles.statLabel}>Repositories</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{profile.followers}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>100%</Text>
              <Text style={styles.statLabel}>Open Focus</Text>
            </View>
          </View>

          <Pressable
            onPress={openGitHub}
            style={styles.gitHubButton}
            accessibilityRole="button"
            accessibilityLabel="Open Zewotr GitHub profile"
          >
            <Text style={styles.gitHubButtonText}>
              Open GitHub Profile (github.com/Zewotr) ↗
            </Text>
          </Pressable>
        </Card>

        {/* Support CTA Banner */}
        <Card variant="soft" style={styles.supportBanner}>
          <View style={styles.supportRow}>
            <Text style={styles.coffeeEmoji}>☕</Text>
            <View style={styles.supportTextContainer}>
              <Text style={styles.supportTitle}>Buy Me a Coffee</Text>
              <Text style={styles.supportSubtitle}>
                Support independent development via Telebirr, CBE, Abyssinia, Bybit, or Crypto.
              </Text>
            </View>
          </View>
          <Button
            title="Support Developer  →"
            onPress={() => router.push('/settings/donate' as any)}
            size="medium"
            fullWidth
            style={styles.supportButton}
          />
        </Card>

        {/* Featured Work */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionHeader}>FEATURED ARCHITECTURE & PROJECTS</Text>
          {FEATURED_PROJECTS.map((proj, idx) => (
            <View key={idx} style={styles.projectItem}>
              <View style={styles.projectTitleRow}>
                <Text style={styles.projectTitle}>{proj.title}</Text>
                <View style={styles.projectTagPill}>
                  <Text style={styles.projectTagText}>{proj.tag}</Text>
                </View>
              </View>
              <Text style={styles.projectDesc}>{proj.description}</Text>
              {idx < FEATURED_PROJECTS.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
        </Card>

        {/* Tech Stack */}
        <Card variant="paper" style={styles.card}>
          <Text style={styles.sectionHeader}>TECHNOLOGY EXPERTISE</Text>
          <View style={styles.stackGrid}>
            {TECH_STACK.map((tech, idx) => (
              <View key={idx} style={styles.stackPill}>
                <Text style={styles.stackText}>{tech}</Text>
              </View>
            ))}
          </View>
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
  profileCard: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.greenSoft,
    borderWidth: 2,
    borderColor: colors.green,
    marginRight: spacing.md,
  },
  headerInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    fontSize: 20,
    fontWeight: typography.weights.black,
    color: colors.ink,
  },
  liveBadge: {
    backgroundColor: '#e6f4ed',
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: radius.xs,
    borderWidth: 1,
    borderColor: '#bce4ce',
  },
  liveBadgeText: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
  },
  handle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.green,
    marginTop: 2,
  },
  location: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: 2,
  },
  bio: {
    fontSize: typography.sizes.body,
    color: colors.ink,
    lineHeight: 22,
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  statBox: {
    flex: 1,
    backgroundColor: colors.paperSoft,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: typography.weights.black,
    color: colors.ink,
  },
  statLabel: {
    fontSize: typography.sizes.micro,
    color: colors.muted,
    marginTop: 2,
  },
  gitHubButton: {
    backgroundColor: colors.paperHover,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineDark,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  gitHubButtonText: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  supportBanner: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
    backgroundColor: '#f5faf7',
    borderWidth: 1,
    borderColor: '#cce8d9',
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  coffeeEmoji: {
    fontSize: 32,
    marginRight: spacing.md,
  },
  supportTextContainer: {
    flex: 1,
  },
  supportTitle: {
    fontSize: typography.sizes.h3,
    fontWeight: typography.weights.black,
    color: colors.greenDark,
  },
  supportSubtitle: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 18,
  },
  supportButton: {
    marginTop: spacing.xs,
  },
  card: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.2,
    marginBottom: spacing.md,
  },
  projectItem: {
    marginBottom: spacing.sm,
  },
  projectTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  projectTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  projectTagPill: {
    backgroundColor: colors.greenSoft,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  projectTagText: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
  },
  projectDesc: {
    fontSize: typography.sizes.small,
    color: colors.muted,
    lineHeight: 18,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing.md,
  },
  stackGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  stackPill: {
    backgroundColor: colors.paperSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.line,
  },
  stackText: {
    fontSize: typography.sizes.small,
    fontWeight: typography.weights.medium,
    color: colors.ink,
  },
});

