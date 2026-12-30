# Modas Preta

Site estático com catálogo público e painel de estoque/vendas autenticado. O Supabase fornece autenticação, banco de dados, políticas RLS e armazenamento de fotos; nenhum segredo de servidor é usado pelo navegador.

## Configuração do Supabase

1. Crie um projeto no [Supabase](https://supabase.com/) e abra **SQL Editor**.
2. Execute o conteúdo completo de `supabase-setup.sql` para criar tabelas, funções, políticas de acesso e o bucket de fotos.
3. Em **Authentication > Settings**, desative novos cadastros (signups). Em **Authentication > Users**, crie a conta do proprietário com e-mail e senha.
4. Copie o UUID dessa conta e autorize somente esse usuário executando no SQL Editor:

   ```sql
   insert into public.store_admins (user_id)
   values ('UUID-DO-USUARIO-ADMIN');
   ```

5. Em **Project Settings > API**, copie a Project URL e a chave pública `anon`/publishable para `supabase-config.js`. Esse arquivo pode ser servido publicamente; nunca use uma chave `service_role` nele.
6. Em **Authentication > URL Configuration**, defina **Site URL** como `https://ghotstriderunck.github.io/Loja_Modas_Preta/admin.html` e adicione o mesmo endereço à lista de **Redirect URLs** para permitir a recuperação de senha no site publicado.
7. Publique os arquivos do repositório em um host estático com HTTPS. Para testar localmente, use um servidor HTTP local em vez de abrir os arquivos diretamente.

Para uma loja já configurada, antes de publicar esta versão execute no SQL Editor do Supabase:

```sql
alter table public.products
    add column if not exists image_url_2 text not null default '' check (char_length(image_url_2) <= 2048);
```

Essa migração preserva os produtos e fotos existentes. Sem ela o catálogo e o cadastro atualizados não conseguem acessar a segunda foto.

## Acesso

- Catálogo público: `index.html` (página inicial). Exibe somente variações com quantidade maior que zero. Selecione uma peça para ampliar a foto e consultar descrição, preço, tamanhos e cores; feche a janela pelo botão ou pela tecla Esc. O pedido pelo WhatsApp inclui o nome e um link direto para a peça.
- Os links identificam as variações disponíveis no momento do pedido. Enquanto alguma delas continuar disponível e vinculada à peça, o link abre seus detalhes atuais. Se todas forem removidas ou ficarem sem estoque, o catálogo informa que as variações do link estão indisponíveis, mesmo que outra variação tenha sido cadastrada depois.
- Administração: `admin.html`. Entre com o e-mail e a senha da conta autorizada acima; o botão **Sair** encerra a sessão.
- Se esquecer a senha, use **Esqueci minha senha** na tela de login. Abra o link enviado por e-mail no site publicado e escolha uma nova senha.
- O cadastro usa uma linha por combinação de tamanho/cor. Cada variação permite até duas fotos por URL ou arquivo JPG/PNG/WebP de até 5 MB por foto. Limpe a URL da segunda foto ao editar para removê-la. A foto enviada por arquivo substitui a URL do mesmo campo.
- Variações com nome, categoria, descrição e primeira foto iguais compartilham um card. A segunda foto exibida é a primeira URL válida, diferente da primeira foto, entre as variações disponíveis ordenadas por identificador. Para manter a mesma segunda foto quando o estoque mudar, use a mesma URL em todas as variações.

O painel só é exibido para uma sessão autenticada que também consta em `store_admins`. As operações e os dados são protegidos por RLS e funções SQL; ocultar a interface não é a única barreira. O acesso público ao banco só pode consultar produtos disponíveis. O bucket de imagens é público para que o catálogo carregue as fotos; somente administradores podem enviar/alterar/excluir arquivos. Não armazene dados privados nas imagens.

Os registros que já existiam no `localStorage` do navegador não são enviados automaticamente ao banco. Eles permanecem no dispositivo onde foram gravados; cadastre os produtos no painel Supabase após configurá-lo. Vendas e estoque novos ficam sincronizados no banco.
