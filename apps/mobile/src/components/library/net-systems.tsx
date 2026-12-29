import {
  changeCpNetSystem,
  createCpNetSystem,
  deleteCpNetSystem,
  listCpNetSystems,
  type CampaignDetail,
  type CpNetSystem,
} from '@codexveil/database';
import {
  CP_DEMON_HELP,
  CP_MAX_FLOORS,
  CP_MAX_FLOOR_CONTENTS,
  CP_NET_DIFFICULTIES,
  CP_NET_DVS,
  CP_NET_KINDS,
  CP_NET_STATS,
  addNetBranch,
  addNetContent,
  addNetFloor,
  canBranchFrom,
  cpDefenseTypes,
  cpDemons,
  cpNetDifficulties,
  cpNetKinds,
  moveNetFloor,
  netContent,
  netContentTitle,
  netDifficultyHint,
  netDvLabel,
  netFloors,
  netLife,
  netMaxLife,
  netOptions,
  netPaths,
  netSystemIssues,
  netSystemSummary,
  newNetFloor,
  nodeTarget,
  removeNetBranch,
  removeNetContent,
  removeNetFloor,
  updateNetContent,
  updateNetFloor,
  withNetLife,
  type CpBook,
  type CpNetContent,
  type CpNetDifficulty,
  type CpNetFloor,
  type CpNetKind,
  type CpNetSystemData,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { ArrowDown, ArrowUp, ChevronLeft, GitBranch, Plus, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SavedField, SavedNumberField } from '@/components/cyberpunk-red/ui';
import { Button, IconButton } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { ListRow } from '@/components/ui/list-row';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge, Card, CardTitle } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { campaignCyberpunkPrograms } from '@/lib/books';
import { failureMessage } from '@/lib/errors';
import { useAsyncData } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, radii, spacing } from '@/lib/theme';

type Programs = CpBook['programs'];
type Change = (change: (data: CpNetSystemData) => CpNetSystemData) => void;

const dvOptions = (kind: string) =>
  (kind === 'arquivo' ? [0, ...CP_NET_DVS] : CP_NET_DVS).map((value) => ({
    value: String(value),
    label: netDvLabel(value),
  }));

/** Sistemas (arquiteturas NET) do Cyberpunk RED, iguais aos do site. Só o mestre abre esta aba. */
export function CampaignNetSystems({
  campaign,
  readOnly,
}: {
  campaign: CampaignDetail;
  readOnly: boolean;
}) {
  const { data, error, loading, reload } = useAsyncData(async () => {
    const client = getSupabase();
    const [systems, programs] = await Promise.all([
      listCpNetSystems(client, campaign.id),
      campaignCyberpunkPrograms(client, campaign),
    ]);
    return { systems, programs: programs.filter((program) => program.data.ice) };
  }, `sistemas:${campaign.id}`);
  if (loading) return <LoadingState />;
  if (!data) return <ErrorState message={error ?? 'Tente de novo.'} onRetry={reload} />;
  return (
    <Systems
      campaignId={campaign.id}
      initial={data.systems}
      programs={data.programs}
      canManage={!readOnly}
    />
  );
}

function Systems({
  campaignId,
  initial,
  programs,
  canManage,
}: {
  campaignId: string;
  initial: CpNetSystem[];
  programs: Programs;
  canManage: boolean;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [systems, setSystems] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const open = systems.find((system) => system.id === openId);
  // Uma gravação por vez, cada uma sobre o resultado da anterior.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const stored = useRef(new Map(initial.map((system) => [system.id, system])));

  const put = (system: CpNetSystem) =>
    setSystems((current) => current.map((item) => (item.id === system.id ? system : item)));
  const fail = async (title: string, problem: unknown) => {
    toast({ tone: 'danger', title, description: failureMessage(problem) });
    const fresh = await listCpNetSystems(getSupabase(), campaignId).catch(() => null);
    if (!fresh) return;
    stored.current = new Map(fresh.map((system) => [system.id, system]));
    setSystems(fresh);
  };

  const save = (
    system: CpNetSystem,
    patch: { name?: string; data?: (data: CpNetSystemData) => CpNetSystemData },
  ) => {
    put({
      ...system,
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.data === undefined ? {} : { data: patch.data(system.data) }),
    });
    const task: Promise<void> = queue.current.then(async () => {
      const base = stored.current.get(system.id);
      if (!base) return;
      try {
        const saved = await changeCpNetSystem(getSupabase(), base, patch);
        stored.current.set(saved.id, saved);
        // Com outra gravação na fila, a tela já está à frente: só a última troca o que se vê.
        if (queue.current === task) put(saved);
      } catch (problem) {
        await fail('A mudança não foi salva', problem);
      }
    });
    queue.current = task;
  };

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const made = await createCpNetSystem(getSupabase(), campaignId, { name });
      stored.current.set(made.id, made);
      setSystems((current) =>
        [...current, made].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      );
      setOpenId(made.id);
      setName('');
    } catch (problem) {
      await fail('O sistema não foi criado', problem);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (system: CpNetSystem) => {
    if (
      !(await confirm({
        title: `Apagar “${system.name}”?`,
        message: 'Os andares e tudo que há neles somem. Não dá para desfazer.',
        confirmLabel: 'Apagar',
        tone: 'danger',
      }))
    )
      return;
    setBusy(true);
    try {
      await queue.current;
      await deleteCpNetSystem(getSupabase(), system.id);
      stored.current.delete(system.id);
      setSystems((current) => current.filter((item) => item.id !== system.id));
      setOpenId(null);
      toast({ tone: 'success', title: 'Sistema apagado' });
    } catch (problem) {
      await fail('O sistema não foi apagado', problem);
    } finally {
      setBusy(false);
    }
  };

  if (open)
    return (
      <>
        <Button
          label="Todos os sistemas"
          variant="ghost"
          icon={<ChevronLeft size={16} color={colors.fgSecondary} />}
          onPress={() => setOpenId(null)}
        />
        <SystemEditor
          key={open.id}
          system={open}
          programs={programs}
          canManage={canManage}
          onRename={(next) => save(open, { name: next })}
          onChange={(data) => save(open, { data })}
        />
        {canManage ? (
          <Button
            label="Apagar sistema"
            variant="danger"
            disabled={busy}
            onPress={() => void remove(open)}
          />
        ) : null}
      </>
    );

  return (
    <>
      <AppText variant="muted">
        Sistemas que o Netrunner invade, andar por andar: o que ele encontra e o número que precisa
        vencer. Só você vê; o jogador nunca recebe nada desta aba.
      </AppText>
      {canManage ? (
        <>
          <Field
            label="Nome do sistema novo"
            value={name}
            maxLength={80}
            placeholder="Ex.: Servidor do porto"
            onChangeText={setName}
          />
          <Button
            label="Criar sistema"
            icon={<Plus size={16} color={colors.primaryFg} />}
            loading={busy}
            disabled={!name.trim()}
            onPress={() => void create()}
          />
        </>
      ) : null}
      {systems.map((system) => (
        <ListRow
          key={system.id}
          title={system.name}
          subtitle={`Dificuldade ${cpNetDifficulties[system.data.difficulty].label} · ${netSystemSummary(system.data)}`}
          onPress={() => setOpenId(system.id)}
        />
      ))}
      {systems.length ? null : (
        <EmptyState
          title="Nenhum sistema ainda"
          description="Dê um nome acima e monte os andares: senha, arquivo, nó de controle, Black ICE e demônio."
        />
      )}
    </>
  );
}

function SystemEditor({
  system,
  programs,
  canManage,
  onRename,
  onChange,
}: {
  system: CpNetSystem;
  programs: Programs;
  canManage: boolean;
  onRename: (name: string) => void;
  onChange: Change;
}) {
  const confirm = useConfirm();
  const { data } = system;
  const issues = netSystemIssues(data);
  const full = netFloors(data).length >= CP_MAX_FLOORS;
  return (
    <>
      <Card>
        <CardTitle title={system.name} description={netSystemSummary(data)} />
        <SavedField
          label="Nome"
          value={system.name}
          max={80}
          disabled={!canManage}
          onSave={(next) => {
            if (next.trim()) onRename(next.trim());
          }}
        />
        {canManage ? (
          <PickerField
            label="Dificuldade do sistema"
            value={data.difficulty}
            options={CP_NET_DIFFICULTIES.map((key) => ({
              value: key,
              label: cpNetDifficulties[key].label,
              description: netDifficultyHint(key),
            }))}
            onChange={(value) =>
              onChange((current) => ({ ...current, difficulty: value as CpNetDifficulty }))
            }
          />
        ) : null}
        <AppText variant="small">
          {netDifficultyHint(data.difficulty)} Ela já vem escolhida na DV do que você adicionar; o
          que já está no sistema não muda.
        </AppText>
        <SavedField
          label="Descrição"
          value={data.description}
          max={2000}
          multiline
          disabled={!canManage}
          onSave={(description) => onChange((current) => ({ ...current, description }))}
        />
        <SavedField
          label="Notas do mestre"
          value={data.notes}
          max={4000}
          multiline
          disabled={!canManage}
          onSave={(notes) => onChange((current) => ({ ...current, notes }))}
        />
      </Card>
      {issues.length ? (
        <Notice
          tone="warning"
          title="Fora da montagem do livro (só um aviso: você decide)"
          message={issues.map((issue) => `• ${issue}`).join('\n')}
        />
      ) : null}
      {programs.length ? null : (
        <Notice
          title="Sem a lista de Black ICE"
          message="Ela vem do livro do Cyberpunk RED, que não está liberado nesta campanha. Libere em Livros, no site."
        />
      )}
      {netPaths(data).map((path) => (
        <View key={path.id ?? 'principal'} style={path.id ? styles.branch : styles.path}>
          <View style={styles.head}>
            <AppText variant="heading" style={{ flex: 1 }}>
              {path.title}
            </AppText>
            {path.id && canManage ? (
              <IconButton
                icon={<Trash2 size={18} color={colors.fgSecondary} />}
                accessibilityLabel={`Tirar: ${path.title}`}
                onPress={() =>
                  void confirm({
                    title: 'Tirar este ramo?',
                    message: 'Os andares dele saem do sistema.',
                    confirmLabel: 'Tirar o ramo',
                    tone: 'danger',
                  }).then((yes) => {
                    if (yes) onChange((current) => removeNetBranch(current, path.id!));
                  })
                }
              />
            ) : null}
          </View>
          {path.floors.length ? null : <AppText variant="muted">Nenhum andar aqui ainda.</AppText>}
          {path.floors.map(({ floor, label }, index) => (
            <Floor
              key={floor.id}
              floor={floor}
              label={label}
              first={index === 0}
              last={index === path.floors.length - 1}
              data={data}
              programs={programs}
              canManage={canManage}
              full={full}
              onChange={onChange}
            />
          ))}
          {canManage ? (
            <Button
              compact
              variant="secondary"
              label="Andar mais fundo"
              icon={<Plus size={16} color={colors.fg} />}
              disabled={full}
              onPress={() => {
                const floor = newNetFloor();
                onChange((current) => addNetFloor(current, floor, path.id));
              }}
            />
          ) : null}
        </View>
      ))}
    </>
  );
}

function Floor({
  floor,
  label,
  first,
  last,
  data,
  programs,
  canManage,
  full,
  onChange,
}: {
  floor: CpNetFloor;
  label: string;
  first: boolean;
  last: boolean;
  data: CpNetSystemData;
  programs: Programs;
  canManage: boolean;
  full: boolean;
  onChange: Change;
}) {
  const confirm = useConfirm();
  const remove = async () => {
    const branches = data.branches.some((branch) => branch.from === floor.id);
    if (
      (floor.contents.length || floor.notes || branches) &&
      !(await confirm({
        title: `Tirar “${label}”?`,
        message: branches
          ? 'O que há nele e os ramos que saem dele também saem.'
          : 'O que há nele também sai.',
        confirmLabel: 'Tirar o andar',
        tone: 'danger',
      }))
    )
      return;
    onChange((current) => removeNetFloor(current, floor.id));
  };
  return (
    <Card>
      <View style={styles.head}>
        <AppText style={{ flex: 1, fontFamily: fonts.sansSemiBold, color: colors.fgAccent }}>
          {label}
        </AppText>
        {canManage ? (
          <>
            <IconButton
              icon={<ArrowUp size={18} color={colors.fgSecondary} />}
              accessibilityLabel={`Subir ${label}`}
              disabled={first}
              onPress={() => onChange((current) => moveNetFloor(current, floor.id, -1))}
            />
            <IconButton
              icon={<ArrowDown size={18} color={colors.fgSecondary} />}
              accessibilityLabel={`Descer ${label}`}
              disabled={last}
              onPress={() => onChange((current) => moveNetFloor(current, floor.id, 1))}
            />
            <IconButton
              icon={<Trash2 size={18} color={colors.fgSecondary} />}
              accessibilityLabel={`Tirar ${label}`}
              onPress={() => void remove()}
            />
          </>
        ) : null}
      </View>
      {floor.contents.length ? (
        floor.contents.map((content) => (
          <Content key={content.id} content={content} canManage={canManage} onChange={onChange} />
        ))
      ) : (
        <AppText variant="muted">Andar vazio: escolha o que há nele.</AppText>
      )}
      {canManage && floor.contents.length < CP_MAX_FLOOR_CONTENTS ? (
        <AddContent
          key={data.difficulty}
          floorId={floor.id}
          difficulty={data.difficulty}
          programs={programs}
          onChange={onChange}
        />
      ) : null}
      {canManage || floor.notes ? (
        <SavedField
          label="Notas do andar"
          value={floor.notes}
          max={1000}
          disabled={!canManage}
          onSave={(notes) =>
            onChange((current) => updateNetFloor(current, floor.id, (item) => ({ ...item, notes })))
          }
        />
      ) : null}
      {canManage && canBranchFrom(data, floor.id) ? (
        <Button
          compact
          variant="ghost"
          label="Abrir um ramo a partir daqui"
          icon={<GitBranch size={16} color={colors.fgSecondary} />}
          disabled={full || data.branches.length >= 10}
          onPress={() => onChange((current) => addNetBranch(current, floor.id))}
        />
      ) : null}
    </Card>
  );
}

/** O que adicionar no andar, sempre escolhido em lista. */
function AddContent({
  floorId,
  difficulty,
  programs,
  onChange,
}: {
  floorId: string;
  difficulty: CpNetDifficulty;
  programs: Programs;
  onChange: Change;
}) {
  const [kind, setKind] = useState<CpNetKind | ''>('');
  const [key, setKey] = useState('');
  const [dv, setDv] = useState<number>(cpNetDifficulties[difficulty].dv);
  const options = kind ? netOptions({ programs }, kind) : [];
  const needsKey = kind === 'ice' || kind === 'controle' || kind === 'demonio';
  const needsDv = kind === 'senha' || kind === 'arquivo' || kind === 'controle';
  const chosen = options.find((option) => option.key === key);
  const add = () => {
    if (!kind) return;
    // Sem DV só vale para arquivo.
    const level = dv === 0 && kind !== 'arquivo' ? cpNetDifficulties[difficulty].dv : dv;
    const content = netContent({ programs }, { kind, key, dv: level }, difficulty);
    if (!content) return;
    onChange((current) => addNetContent(current, floorId, content));
    setKind('');
    setKey('');
  };
  return (
    <View style={styles.add}>
      <PickerField
        label="Adicionar neste andar"
        placeholder="O que há aqui?"
        value={kind}
        options={CP_NET_KINDS.map((item) => ({
          value: item,
          label: cpNetKinds[item].label,
          description: cpNetKinds[item].help,
        }))}
        onChange={(value) => {
          setKind(value as CpNetKind);
          setKey('');
        }}
      />
      {kind ? <AppText variant="small">{cpNetKinds[kind].help}</AppText> : null}
      {needsKey && !options.length ? (
        <AppText variant="muted">Libere o livro na campanha para escolher.</AppText>
      ) : null}
      {needsKey && options.length ? (
        <>
          <PickerField
            label={kind === 'controle' ? 'O que ele controla' : 'Qual'}
            placeholder="Escolha na lista"
            value={key}
            options={options.map((option) => ({
              value: option.key,
              label: option.label,
              description: option.hint,
            }))}
            onChange={setKey}
          />
          {chosen ? <AppText variant="small">{chosen.hint}</AppText> : null}
        </>
      ) : null}
      {needsDv ? (
        <PickerField
          label="DV (número a vencer)"
          value={String(dv)}
          options={dvOptions(kind)}
          onChange={(value) => setDv(Number(value))}
        />
      ) : null}
      {kind ? (
        <Button
          compact
          label="Adicionar"
          icon={<Plus size={16} color={colors.primaryFg} />}
          disabled={needsKey && !chosen}
          onPress={add}
        />
      ) : null}
    </View>
  );
}

function Content({
  content,
  canManage,
  onChange,
}: {
  content: CpNetContent;
  canManage: boolean;
  onChange: Change;
}) {
  const title = netContentTitle(content);
  const edit = (change: (item: CpNetContent) => CpNetContent) =>
    onChange((current) => updateNetContent(current, content.id, change));
  const max = netMaxLife(content);
  const life = netLife(content);
  const lifeLabel = content.kind === 'controle' ? 'PV da defesa' : 'REZ atual';
  const target = content.kind === 'controle' ? nodeTarget(content.target) : null;
  const demon = content.kind === 'demonio' ? cpDemons[content.key] : null;
  return (
    <View style={styles.content}>
      <View style={styles.head}>
        <AppText style={{ flex: 1, fontFamily: fonts.sansSemiBold }}>{title}</AppText>
        {canManage ? (
          <IconButton
            icon={<Trash2 size={18} color={colors.fgSecondary} />}
            accessibilityLabel={`Tirar ${title}`}
            onPress={() => onChange((current) => removeNetContent(current, content.id))}
          />
        ) : null}
      </View>
      <View style={styles.badges}>
        {content.kind === 'ice' ? <Badge label="Black ICE" tone="danger" /> : null}
        {demon ? <Badge label="Demônio" tone="warning" /> : null}
        {'dv' in content ? <Badge label={netDvLabel(content.dv)} /> : null}
        {max && !life ? <Badge label="Desativado" tone="success" /> : null}
      </View>
      <AppText variant="small">
        {cpNetKinds[content.kind].help}
        {content.kind === 'ice' && content.class ? ` Classe: ${content.class}.` : ''}
      </AppText>
      {content.kind === 'ice' ? (
        <>
          {CP_NET_STATS.map((stat) => (
            <View key={stat.key} style={styles.head}>
              <AppText style={{ width: 76, fontFamily: fonts.sansSemiBold, fontSize: 14 }}>
                {stat.label} {stat.key === 'rez' ? content.maxRez : content[stat.key]}
              </AppText>
              <AppText variant="small" style={{ flex: 1 }}>
                {stat.help}
              </AppText>
            </View>
          ))}
          {content.text ? <AppText style={{ fontSize: 14 }}>{content.text}</AppText> : null}
        </>
      ) : null}
      {demon ? (
        <>
          <AppText style={{ fontSize: 14 }}>
            REZ {demon.rez} · Interface {demon.interface} · {demon.actions} ações NET por turno ·
            Combate {demon.combat}
          </AppText>
          <AppText variant="small">{CP_DEMON_HELP}</AppText>
        </>
      ) : null}
      {target ? (
        <>
          <AppText style={{ fontSize: 14 }}>{target.text}</AppText>
          <AppText variant="small">
            {cpDefenseTypes[target.type].label}: {cpDefenseTypes[target.type].help}
            {target.counter ? ` Desligar por fora, sem a NET: DV ${target.counter}.` : ''}
          </AppText>
        </>
      ) : null}
      {max ? (
        <View style={styles.life}>
          <Button
            compact
            variant="secondary"
            label="−"
            accessibilityLabel={`Diminuir ${lifeLabel} de ${title}`}
            disabled={!canManage || life <= 0}
            onPress={() => edit((item) => withNetLife(item, netLife(item) - 1))}
          />
          <View style={{ flex: 1 }}>
            <SavedNumberField
              label={`${lifeLabel} (de ${max})`}
              value={life}
              max={max}
              disabled={!canManage}
              onSave={(value) => edit((item) => withNetLife(item, value))}
            />
          </View>
          <Button
            compact
            variant="secondary"
            label="+"
            accessibilityLabel={`Aumentar ${lifeLabel} de ${title}`}
            disabled={!canManage || life >= max}
            onPress={() => edit((item) => withNetLife(item, netLife(item) + 1))}
          />
        </View>
      ) : null}
      {max && canManage && life < max ? (
        <Button
          compact
          variant="ghost"
          label="Encher"
          accessibilityLabel={`Encher ${lifeLabel} de ${title}`}
          onPress={() => edit((item) => withNetLife(item, netMaxLife(item)))}
        />
      ) : null}
      {'dv' in content && canManage ? (
        <PickerField
          label="DV"
          title={`DV: ${title}`}
          value={String(content.dv)}
          options={dvOptions(content.kind)}
          onChange={(value) =>
            edit((item) => ('dv' in item ? { ...item, dv: Number(value) } : item))
          }
        />
      ) : null}
      {canManage || content.notes ? (
        <SavedField
          label={content.kind === 'arquivo' ? 'O que há no arquivo (notas)' : 'Notas'}
          value={content.notes}
          max={1000}
          disabled={!canManage}
          onSave={(notes) => edit((item) => ({ ...item, notes }))}
        />
      ) : null}
    </View>
  );
}

const box = { gap: spacing[2], padding: spacing[3], borderWidth: 1, borderRadius: radii.md };
const styles = StyleSheet.create({
  path: { gap: spacing[3] },
  branch: {
    gap: spacing[3],
    paddingLeft: spacing[3],
    borderLeftWidth: 2,
    borderLeftColor: colors.lineStrong,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  life: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing[2] },
  add: { ...box, borderColor: colors.lineStrong, borderStyle: 'dashed' },
  content: { ...box, borderColor: colors.line, backgroundColor: colors.sunken },
});
