import { useRouter } from 'expo-router';
import React from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Header, StatusChip } from '../../src/components';
import { useImportStore } from '../../src/features/importer/importStore';
import { colors, radius, spacing, typography } from '../../src/theme';

export default function ImportReviewScreen() {
  const router = useRouter();
  const { pendingReviewItems, toggleItemIncluded } = useImportStore();

  const includedItems = pendingReviewItems.filter((i) => i.included);
  const totalBytes = includedItems.reduce((acc, i) => acc + i.file.size, 0);
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);

  const handleStartImport = () => {
    if (includedItems.length === 0) return;
    router.push('/import/progress');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Review Import" onBack={() => router.back()} />
      <View style={styles.container}>
        {/* Storage Summary Banner */}
        <Card variant="paper" style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View>
              <Text style={styles.summaryLabel}>READY TO IMPORT</Text>
              <Text style={styles.summaryValue}>
                {includedItems.length} of {pendingReviewItems.length} titles
              </Text>
            </View>
            <View style={styles.sizeBadge}>
              <Text style={styles.sizeBadgeText}>{totalMb} MB</Text>
            </View>
          </View>
        </Card>

        {/* Selected Files List */}
        <FlatList
          data={pendingReviewItems}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const sizeMb = (item.file.size / (1024 * 1024)).toFixed(1);
            return (
              <Card
                variant="paper"
                style={[
                  styles.itemCard,
                  !item.included && styles.itemCardDisabled,
                  item.isDuplicate && styles.itemCardDuplicate,
                ]}
              >
                <View style={styles.itemHeader}>
                  <StatusChip
                    label={item.metadata.kind === 'movie' ? 'MOVIE' : 'EPISODE'}
                    variant={item.metadata.kind === 'movie' ? 'blue' : 'green'}
                  />
                  {item.isDuplicate && (
                    <StatusChip label="DUPLICATE" variant="amber" />
                  )}
                  <Switch
                    value={item.included}
                    onValueChange={() => toggleItemIncluded(item.id)}
                    trackColor={{ false: '#dce4dd', true: colors.green }}
                    thumbColor={colors.paper}
                  />
                </View>

                <Text style={styles.itemTitle} numberOfLines={2}>
                  {item.metadata.title}
                </Text>

                <View style={styles.metaRow}>
                  <Text style={styles.metaFilename} numberOfLines={1}>
                    {item.file.name}
                  </Text>
                  <Text style={styles.metaSize}>{sizeMb} MB</Text>
                </View>

                {item.isDuplicate && (
                  <Text style={styles.duplicateNotice}>
                    A file with this name or checksum already exists in your library.
                  </Text>
                )}
              </Card>
            );
          }}
        />

        {/* Action Footer */}
        <View style={styles.footer}>
          <Button
            title={
              includedItems.length > 0
                ? `Import ${includedItems.length} Files (${totalMb} MB)  →`
                : 'Select At Least 1 File'
            }
            onPress={handleStartImport}
            disabled={includedItems.length === 0}
            size="large"
            fullWidth
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  summaryCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: typography.sizes.micro,
    fontWeight: typography.weights.bold,
    color: colors.muted,
    letterSpacing: 1.1,
  },
  summaryValue: {
    fontSize: typography.sizes.h3,
    fontWeight: typography.weights.black,
    color: colors.ink,
    marginTop: 2,
  },
  sizeBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.greenSoft,
  },
  sizeBadgeText: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.greenDark,
  },
  listContent: {
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  itemCard: {
    padding: spacing.md,
  },
  itemCardDisabled: {
    opacity: 0.6,
  },
  itemCardDuplicate: {
    borderColor: colors.amberBorder,
    backgroundColor: '#fffdf9',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  itemTitle: {
    fontSize: typography.sizes.body,
    fontWeight: typography.weights.bold,
    color: colors.ink,
    marginVertical: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaFilename: {
    flex: 1,
    fontSize: typography.sizes.small - 1,
    color: colors.muted,
    marginRight: spacing.sm,
  },
  metaSize: {
    fontSize: typography.sizes.small - 1,
    fontWeight: typography.weights.bold,
    color: colors.ink,
  },
  duplicateNotice: {
    fontSize: typography.sizes.micro + 1,
    color: colors.amberDark,
    marginTop: spacing.xs,
  },
  footer: {
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
});

