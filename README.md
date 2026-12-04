# 🌾 AgroEx Sertão — Plataforma de Comércio Direto da Agricultura Familiar

O **AgroEx** é um aplicativo móvel desenvolvido em React Native com Expo, voltado para o fortalecimento da agricultura familiar no **Alto Sertão Alagoano**. A plataforma conecta produtores rurais diretamente aos consumidores finais, eliminando atravessadores e promovendo a inclusão digital por meio de **anúncios por comando de voz** (com transcrição e preenchimento automático dos campos) para agricultores com pouca familiaridade com leitura ou escrita.

---

## 🚀 Funcionalidades Principais

- **Anúncio por Voz com IA e Transcrição Automática:** O produtor fala naturalmente o que deseja vender (produto, quantidade, preço e município) e o sistema transcreve e preenche os dados automaticamente.
- **Cadastro Tradicional (Por Escrita):** Formulário completo com classificação automática de categoria, seleção de unidade de medida, preço, localização e upload de foto (câmera ou galeria).
- **Vitrine Categorizada:** Navegação intuitiva por categorias regionais (*Frutas e Hortaliças*, *Derivados Vegetais*, *Animais Vivos*, *Derivados Animais*, entre outras).
- **Negociação e Pedidos Diretos:** Registro de pedidos e contato imediato entre comprador e produtor rural sem taxas de intermediação.
- **Persistência e Sincronização de Dados:** Armazenamento em nuvem (Supabase) com banco de dados local offline-first (WatermelonDB) para garantir a integridade dos anúncios e pedidos.

---

## 🛠️ Tecnologias Utilizadas

- **Front-end Mobile:** React Native com Expo (Expo Router, diretório raiz `src/app`, React Compiler habilitado) e TypeScript
- **Estilização:** React Native `StyleSheet` (interface acessível com alto contraste e botões amplos)
- **Backend & Banco de Dados (BaaS):** Supabase (PostgreSQL e Supabase Auth)
- **Banco de Dados Local & Sincronização:** WatermelonDB (`LokiJSAdapter`) com camada de sincronização offline/online (`src/database/sync.ts`)
- **Inteligência Artificial & Transcrição de Voz:** Groq API utilizando o modelo **`whisper-large-v3-turbo`** com prompt contextualizado para produtos rurais, medidas e DDD regional (82) e filtro anti-alucinação
- **Recursos Nativos & Mídia:**
  - `expo-audio` (gravação de voz em alta qualidade e gerenciamento de permissões)
  - `expo-file-system` (envio multipart de arquivos de áudio para a API)
  - `expo-image-picker` (captura pela câmera e seleção na galeria)
  - `expo-image-manipulator` (redimensionamento, compressão e codificação Base64 de imagens)

---

## 🗄️ Modelo Lógico do Banco de Dados

O banco de dados relacional (PostgreSQL via Supabase) é composto por 3 tabelas principais: **`usuarios`**, **`produtos`** e **`pedidos`**.

### 1. `usuarios`
Armazena o perfil e os dados de contato dos produtores rurais e compradores cadastrados na plataforma.
- **`id`** (`uuid`, PK) — Identificador único do usuário (vinculado à autenticação)
- **`perfil`** (`text`) — Tipo de conta do usuário (`produtor` ou `comprador`)
- **`nome_completo`** (`text`) — Nome completo do produtor ou comprador
- **`telefone`** (`text`) — Telefone de contato para negociação
- **`municipio`** (`text`) — Município de residência/atuação (ex.: *Pariconha - AL*, *Delmiro Gouveia*, *Inhapi*, *Olho D'água do Casado*)
- **`endereco`** (`text`) — Povoado, sítio ou endereço local
- **`created_at`** (`timestamptz`) — Data e hora de criação do registro
- **`updated_at`** (`timestamptz`) — Data e hora da última atualização

### 2. `produtos`
Armazena os anúncios de produtos agropecuários publicados pelos produtores na vitrine.
- **`id`** (`uuid`, PK) — Identificador único do anúncio
- **`nome`** (`text`) — Nome normalizado do produto
- **`titulo`** (`text`) — Título principal exibido no anúncio
- **`categoria`** (`text`) — Categoria do produto (ex.: *Frutas e Hortaliças*, *Derivados Vegetais*, *Derivados Animais*)
- **`preco`** (`numeric`) — Valor unitário do produto em Reais (R$)
- **`unidade`** (`text`) — Unidade de medida (ex.: *Por Kg*, *Por litro*, *Unidade*, *Por unidade*)
- **`quantidade`** (`numeric`) — Quantidade disponível em estoque
- **`localizacao`** (`text`) — Local de retirada ou feira livre
- **`municipio`** (`text`) — Município de origem do produto
- **`descricao`** (`text`) — Descrição detalhada ou transcrição do comando de voz
- **`imagem_url`** (`text`, nullable) — Imagem do produto armazenada em Base64 (`data:image/jpeg;base64,...`) ou URL
- **`produtor_id`** (`uuid`, FK → `usuarios.id`) — Identificador do produtor anunciante
- **`produtor_nome`** (`text`) — Nome do produtor exibido no anúncio
- **`produtor_telefone`** (`text`) — Telefone de contato do produtor
- **`created_at`** (`timestamptz`) — Data e hora de criação do anúncio
- **`updated_at`** (`timestamptz`) — Data e hora da última edição
- **`deleted_at`** (`timestamptz`, nullable) — Controle de exclusão lógica (*soft delete*)

### 3. `pedidos`
Registra os pedidos e negociações realizados pelos compradores junto aos produtores.
- **`id`** (`uuid`, PK) — Identificador único do pedido
- **`produto_id`** (`uuid`, FK → `produtos.id`) — Referência ao produto solicitado
- **`produto_titulo`** (`text`) — Título do produto no momento do pedido
- **`produto_imagem`** (`text`, nullable) — Imagem do produto associada ao pedido
- **`preco_unitario`** (`numeric`) — Preço unitário acordado no pedido
- **`unidade`** (`text`) — Unidade de medida do item pedido
- **`quantidade_solicitada`** (`numeric`) — Quantidade solicitada pelo comprador
- **`comprador_id`** (`uuid`, FK → `usuarios.id`) — Identificador do usuário comprador
- **`produtor_id`** (`uuid`, FK → `usuarios.id`) — Identificador do usuário produtor
- **`produtor_nome`** (`text`) — Nome do produtor responsável
- **`localizacao`** (`text`) — Local de retirada combinado
- **`status`** (`text`) — Estado atual do pedido (`confirmado`, `concluido`, etc.)
- **`created_at`** (`timestamptz`) — Data e hora em que o pedido foi registrado

### Diagrama de Relacionamentos (Cardinalidade)
```text
usuarios (1) ────────< (N) produtos   [usuarios.id -> produtos.produtor_id]
usuarios (1) ────────< (N) pedidos    [usuarios.id -> pedidos.comprador_id]
usuarios (1) ────────< (N) pedidos    [usuarios.id -> pedidos.produtor_id]
produtos (1) ────────< (N) pedidos    [produtos.id -> pedidos.produto_id]
```

---

## ⚙️ Configuração Necessária para Executar o Projeto

### Pré-requisitos
- [Node.js](https://nodejs.org/) (versão 18 ou superior)
- Gerenciador de pacotes `npm` (incluso no Node.js)
- Aplicativo **Expo Go** instalado no smartphone Android/iOS ou emulador Android (ex.: Android Studio / BlueStacks)
- Chave de API ativa na [Groq Cloud](https://console.groq.com/) para o reconhecimento de voz

### Passo a Passo de Instalação

1. **Clone o repositório:**
   ```bash
   git clone https://github.com/Maininha/AgroEx.git
   cd AgroEx
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Configure a variável de ambiente:**
   Crie um arquivo `.env` na raiz do projeto contendo a chave da API da Groq utilizada para a transcrição de áudio:
   ```env
   EXPO_PUBLIC_GROQ_API_KEY=sua-chave-api-groq
   ```
   *(Nota: A conexão com o banco de dados Supabase já está configurada em `src/services/supabase.ts`.)*

4. **Inicie o servidor de desenvolvimento (limpando o cache):**
   ```bash
   npx expo start -c
   ```

5. **Execute o aplicativo:**
   - Pressione **`a`** no terminal para abrir diretamente no emulador Android conectado; ou
   - Escaneie o **QR Code** exibido no terminal utilizando o aplicativo **Expo Go** no dispositivo móvel.