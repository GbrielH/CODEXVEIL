import { summarizeSheet } from '@codexveil/rpg-systems';
import { useRouter } from 'expo-router';
import { UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { HealthBar } from '@/components/ui/health-bar';
import { AppText, Card, CardTitle } from '@/components/ui/primitives';
import { colors, fonts, radii, spacing } from '@/lib/theme';
import { useGmTable } from './gm-table';
import { characterCombatState } from './roster';
import { Conditions, HpAdjust, WoundLine } from './target-status';

/** Personagens dos jogadores: vida, condições e a ficha a um toque, com ou sem turnos abertos. */
export function Party() {
  const { campaign, party, systemId, canManage } = useGmTable();
  const router = useRouter();
  return (
    <Card>
      <CardTitle
        title="Grupo"
        description="Personagens dos jogadores. O que você muda aqui aparece na ficha deles na hora."
      />
      {party.length === 0 ? (
        <AppText variant="muted">
          Nenhum personagem na campanha ainda. Cada jogador vincula o dele depois de aceitar o
          convite.
        </AppText>
      ) : null}
      {party.map((character) => {
        const hp = character.resources.find((resource) => resource.display === 'health');
        const others = character.resources.filter((resource) => resource.display !== 'health');
        const wound = characterCombatState(systemId, character);
        const { subtitle } = summarizeSheet(systemId, character.sheet);
        return (
          <View key={character.id} style={styles.entry}>
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                <AppText style={{ fontFamily: fonts.sansMedium }}>{character.name}</AppText>
                <AppText variant="small">
                  {[subtitle, `Jogador: ${character.ownerName}`].filter(Boolean).join(' · ')}
                </AppText>
              </View>
              <Button
                label="Ficha"
                variant="secondary"
                accessibilityLabel={`Abrir a ficha de ${character.name}`}
                icon={<UserRound size={16} color={colors.fg} />}
                onPress={() => router.push(`/personagem/${character.id}?campanha=${campaign.id}`)}
              />
            </View>
            {hp ? <HealthBar current={hp.current} max={hp.max} temp={hp.temp} /> : null}
            {wound ? <WoundLine status={wound} /> : null}
            {others.length ? (
              <AppText variant="small">
                {others
                  .map(
                    (resource) =>
                      `${resource.label} ${resource.current}${resource.max === null ? '' : `/${resource.max}`}`,
                  )
                  .join(' · ')}
              </AppText>
            ) : null}
            {canManage && hp ? <HpAdjust target={{ type: 'character', character }} /> : null}
            <Conditions target={{ type: 'character', character }} />
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  entry: {
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
});
