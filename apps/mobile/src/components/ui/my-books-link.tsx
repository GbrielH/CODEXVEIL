import { Linking } from 'react-native';
import { siteUrl } from '@/lib/supabase';
import { Button } from './button';

/** "Meus livros" fica no site (o upload do pacote é por arquivo): o app abre a página direto. */
export function MyBooksButton({ label = 'Abrir Meus livros no site' }: { label?: string }) {
  return (
    <Button
      compact
      variant="secondary"
      label={label}
      accessibilityLabel="Abrir Meus livros no site, para importar o livro"
      onPress={() => void Linking.openURL(`${siteUrl}/livros`)}
    />
  );
}
