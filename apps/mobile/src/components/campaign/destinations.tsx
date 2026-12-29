import {
  BookOpen,
  CalendarClock,
  Dices,
  Gamepad2,
  House,
  LayoutGrid,
  Map as MapIcon,
  NotebookPen,
  ScrollText,
  Settings,
  Sparkles,
  Tent,
  UserPlus,
  UserRound,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';
import { Panel, PanelRow, SectionTitle, useSurface } from '@/components/ui/panel';
import type { DestinationGroup, DestinationKey } from '@/lib/campaign-nav';
import { spacing } from '@/lib/theme';

export const destinationIcons: Record<DestinationKey, LucideIcon> = {
  inicio: House,
  ficha: UserRound,
  jogo: Gamepad2,
  mapa: MapIcon,
  quadro: LayoutGrid,
  sessao: CalendarClock,
  revelacoes: ScrollText,
  dados: Dices,
  biblioteca: BookOpen,
  guia: Zap,
  acampamento: Tent,
  anotacoes: NotebookPen,
  momentos: Sparkles,
  convites: UserPlus,
  configuracoes: Settings,
};

/** Os destinos menos usados em grupos com título; em tela larga, dois grupos por linha. */
export function DestinationGroups({
  groups,
  columns = 1,
  onOpen,
}: {
  groups: DestinationGroup[];
  columns?: 1 | 2;
  onOpen: (key: DestinationKey) => void;
}) {
  const surface = useSurface();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[5] }}>
      {groups.map((group) => (
        <View
          key={group.title}
          style={{ flexBasis: columns === 2 ? '46%' : '100%', flexGrow: 1, gap: spacing[3] }}
        >
          <SectionTitle title={group.title} />
          <Panel>
            {group.items.map((item) => {
              const Icon = destinationIcons[item.key];
              return (
                <PanelRow
                  key={item.key}
                  icon={<Icon size={20} color={surface.icon} />}
                  title={item.label}
                  subtitle={item.hint}
                  onPress={() => onOpen(item.key)}
                />
              );
            })}
          </Panel>
        </View>
      ))}
    </View>
  );
}
