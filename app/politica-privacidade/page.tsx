import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { publicMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_URL } from "@/lib/contact";

export const metadata = publicMetadata({
  title: "Política de Privacidade | Anderson Palafoz",
  description:
    "Como Anderson Palafoz, Professor de Inglês, trata dados pessoais: conta, aulas, Speaking, pagamentos Stripe/Pix, cookies, analytics e seus direitos na LGPD.",
  path: "/politica-privacidade",
});

type Section = {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  table?: { caption: string; headers: string[]; rows: string[][] };
};

const sections: Section[] = [
  {
    title: "1. Quem é o responsável pelos seus dados",
    paragraphs: [
      "O responsável (controlador) pelo tratamento dos dados pessoais neste site é Anderson Bacelar Palafoz, Professor de Inglês, em Salvador/BA. O documento fiscal (CPF ou CNPJ, conforme o regime em definição com contador) e o endereço completo constam do contrato e da cópia entregue ao aluno e serão publicados nesta página e nos Termos e condições assim que o regime for definido — nenhum número ou endereço é exibido antes dessa confirmação.",
      "Canal de privacidade: para qualquer pedido sobre seus dados (acesso, correção, exclusão, revogação de consentimento etc.), escreva para " + CONTACT_EMAIL + " com o assunto \"Privacidade/LGPD\" seguido do pedido (ex.: \"Privacidade/LGPD — exclusão dos meus dados\"), ou fale pelo WhatsApp 71 99122-2257 identificando o pedido como de privacidade. É esse canal rotulado que garante o registro e o prazo de resposta da seção 13.",
      "Pessoa idosa tem atenção reforçada: esta política e os avisos importantes usam linguagem direta, sem letra miúda; você pode ampliar o texto com o zoom do navegador, pedir a explicação pelo WhatsApp ou e-mail e ser acompanhado por pessoa de sua confiança ao tratar de matrícula, pagamento ou dados — sem nunca compartilhar sua senha com ninguém, nem conosco. Nenhum pedido seu depende só de formulário: o canal humano da seção 1 atende também quem tem dificuldade com o site, e tratamos a pessoa idosa como hipervulnerável nas comunicações sobre preço, prazo e consentimento, confirmando o entendimento antes de qualquer contratação.",
      "Esta política explica, em linguagem direta, quais dados são coletados, para quê, com quem são compartilhados para o serviço funcionar, por quanto tempo ficam guardados e como você exerce seus direitos previstos na Lei Geral de Proteção de Dados (LGPD). Ela vale para visitantes, alunos, responsáveis por alunos menores de idade e professores com conta na plataforma.",
    ],
  },
  {
    title: "2. Dados de Identificação e de conta",
    paragraphs: ["Coletamos apenas o necessário para prestar o serviço educacional e gerenciar a sua conta:"],
    bullets: [
      "Dados de Identificação e contato: nome, nome social (se você informar), e-mail, telefone/WhatsApp, cidade/localização e uma breve bio, quando preenchidos no perfil. O telefone é usado para contato sobre aulas, horários e pagamentos, e não é exibido para outros alunos.",
      "Data de nascimento, somente quando ela for informada em cadastro, matrícula, ficha de turma ou importação de lista feita pela escola/professor. Ela serve para identificar o aluno, confirmar faixa etária e organizar turmas e certificados; se a data estiver errada ou não for mais necessária, você ou o responsável pode pedir correção ou exclusão.",
      "Foto de perfil (avatar), se você enviar uma. A foto é exibida para você, para o professor e para colegas nas áreas internas (por exemplo, fórum e comentários) e fica acessível por link direto de difícil adivinhação, sem senha: não envie foto que você não queira ver associada ao seu nome. Antes de guardar, removemos os metadados da imagem (EXIF), inclusive localização de foto de celular. Ao trocar ou remover a foto, o arquivo anterior é apagado do armazenamento.",
      "CPF, somente se você optar por preencher esse campo opcional do perfil. Ele aparece mascarado na tela, pode ser apagado por você a qualquer momento e não é exibido para outros alunos.",
      "Dados de acesso: se você entra com a conta Google, recebemos do Google o nome, o e-mail e a foto associados à conta, para identificar você; a sua senha do Google nunca é recebida por este site. Se você entra com e-mail e senha do próprio site, a senha fica guardada apenas de forma criptografada (hash), nunca em texto legível.",
      "Papel da conta (aluno, professor ou administração), situação de aprovação e datas de cadastro e de acesso, para segurança e controle de permissões.",
      "Endereço residencial, somente para aula presencial na residência do aluno ou entrega combinada, e contato de emergência (nome e telefone de pessoa indicada por você ou pelo responsável), somente quando informado para segurança durante as aulas. Saúde, acessibilidade e condição social têm inventário e regras próprias na seção 3.",
    ],
  },
  {
    title: "3. Dados sensíveis e dados de proteção reforçada (art. 11 da LGPD)",
    paragraphs: [
      "Alguns dados só são tratados com o seu consentimento específico e em destaque (art. 11, I, da LGPD), dado separadamente da matrícula, para a finalidade explicada no momento da coleta. Você pode recusar ou revogar esse consentimento a qualquer momento, sem perder o acesso às aulas; quando o dado for indispensável para uma adaptação ou para a segurança, combinamos uma alternativa com você. Esses dados têm acesso restrito ao professor e à administração autorizada, nunca aparecem no ranking, nunca são usados para publicidade e são eliminados nos prazos da seção 12.",
    ],
    bullets: [
      "Saúde: apenas o que você ou o responsável informar voluntariamente por ser relevante para a aula (por exemplo, alergia, medicação ou condição que exija cuidado em aula presencial). Não pedimos diagnóstico nem prontuário.",
      "Acessibilidade: deficiência, necessidade de adaptação, recurso de tecnologia assistiva e formato de material de que você precisa, para preparar a adaptação combinada (veja a página de Acessibilidade). Basta descrever a necessidade prática; não exigimos laudo para adaptar a aula.",
      "Emergência: nome e telefone do contato de emergência e, se você quiser informar, a orientação essencial para um atendimento urgente durante a aula. Avise a pessoa indicada de que o contato dela foi informado para essa finalidade.",
      "Endereço residencial: tratado com proteção reforçada, somente para realizar a aula presencial na sua residência ou uma entrega combinada; não é exibido para outros alunos nem usado para outra finalidade.",
      "Condição social: somente quando você solicitar benefício ou desconto de acesso social, apenas a informação necessária para avaliar o pedido, sem exposição do motivo a outros alunos e sem uso para qualquer outra finalidade.",
      "Voz nas gravações de Speaking: a gravação pode revelar características da sua voz; ela só é enviada com o consentimento separado descrito na seção 7 e nunca é usada para identificação biométrica nem para publicidade.",
    ],
  },
  {
    title: "4. Dados acadêmicos, atividades e comunicações",
    paragraphs: ["Para acompanhar o seu aprendizado, a plataforma registra:"],
    bullets: [
      "matrículas, cursos e turmas, frequência, progresso em aulas e atividades, notas, feedback do professor e certificados emitidos;",
      "textos de Writing, incluindo rascunho salvo automaticamente enquanto você escreve e as versões entregues;",
      "gravações e transcrições de Speaking (detalhes na seção 7);",
      "pontos, medalhas e sequência de estudos (gamificação). O ranking entre alunos está atualmente desligado e seu nome não é exibido em ranking. Se ele for ativado no futuro, será visível somente para alunos aprovados matriculados nos mesmos cursos que você, nunca público na internet, com participação opcional e saída a qualquer momento (opt-out) pelo perfil ou pelo canal de privacidade, sem prejuízo de pontos, medalhas ou acesso; menor de idade só entraria com autorização específica do responsável legal (seção 9);",
      "mensagens enviadas pelo formulário de contato, pelo sistema de mensagens da plataforma e participações em fóruns, quando houver;",
      "suas anotações de aula e, separadamente, anotações administrativas e pedagógicas registradas pelo professor ou pela administração sobre matrícula, turma, frequência, pagamento, certificado e acompanhamento. Se uma anotação sua for excluída pela administração, fica registrado quem excluiu e quando, para você saber o que aconteceu;",
      "exportações internas em CSV ou planilha feitas pelo professor/administração para organizar alunos, presença, notas e turmas. Nessas exportações podem sair nome, e-mail, turma, presença, nota e feedback — inclusive de atividade de Speaking quando ela tiver nota/feedback. O áudio de Speaking e a transcrição não vão nesses arquivos CSV/planilha, e o CPF não sai na exportação geral de usuários. O arquivo exportado é de uso interno, fica só com o professor/administração autorizada, não é enviado por link público nem para terceiros, e a cópia de trabalho é descartada com exclusão do arquivo (inclusive da lixeira) em até 30 dias após o uso ou ao fim da finalidade, o que ocorrer primeiro;",
      "verificação pública de certificado: quem informa o código do certificado vê somente o mínimo para conferir a autenticidade — nome do titular, curso, nível, data de emissão, código e se o certificado está válido ou revogado, com acesso ao PDF por link temporário. Não aparecem e-mail, telefone, CPF, notas, frequência nem outros dados da conta. A consulta tem limite de tentativas por endereço IP para impedir varredura de códigos; mesmo assim, compartilhe o código só com quem precisa verificar o seu certificado;",
      "participações em fóruns e comentários passam por moderação e podem ser denunciadas por qualquer pessoa pelo canal da seção 1 (assunto \"Denúncia\"), indicando página, autor e data, se souber; as regras de remoção e os registros de acesso estão na seção 14;",
      "respostas do teste de nível e do pedido de aula experimental, para indicar o formato adequado e responder ao seu contato.",
    ],
  },
  {
    title: "5. Pagamentos: Stripe, Pix e cartão",
    paragraphs: [
      "Nas compras pelo site, quem processa o pagamento é o Stripe. Você digita os dados do cartão na página segura do Stripe: número do cartão, validade e código de segurança não passam por este site e não ficam guardados aqui. Quando o Pix aparece como opção no checkout, ele também é processado pelo Stripe.",
      "Do Stripe recebemos e guardamos apenas o necessário para liberar seu acesso e comprovar a compra: identificador da sessão e do pagamento, produto ou curso comprado, valor, situação (pago, pendente, reembolsado ou contestado) e o e-mail e nome informados na compra. Quando um Pix é combinado diretamente comigo, fora do site, registro na ficha do aluno o valor e a data para controle do pagamento; não guardo dados da sua conta bancária.",
      "O Stripe trata os dados de pagamento conforme a política de privacidade dele e as exigências das bandeiras e dos bancos. Para reembolso, usamos o mesmo meio do pagamento, como descrito nos Termos e condições.",
    ],
  },
  {
    title: "6. Para que usamos os dados (finalidades e bases legais)",
    paragraphs: ["Usamos seus dados somente para:"],
    bullets: [
      "criar e proteger sua conta e liberar os cursos e materiais contratados (execução do contrato);",
      "dar aulas, corrigir atividades, acompanhar progresso, emitir certificado e comunicar horários, faltas e prazos (execução do contrato);",
      "processar pagamentos, reembolsos e registros financeiros e fiscais exigidos por lei (execução do contrato e obrigação legal);",
      "responder contatos, pedidos de aula experimental e dúvidas (procedimentos preliminares ao contrato e legítimo interesse em responder quem procurou o serviço);",
      "manter a segurança da plataforma, prevenir fraude e abuso e registrar eventos administrativos (legítimo interesse e obrigação legal);",
      "entender, de forma agregada, o uso das páginas públicas (legítimo interesse, com as proteções da seção 10);",
      "recursos opcionais que dependem da sua escolha expressa, como a revisão automática de texto (consentimento, que você pode não dar ou retirar);",
      "dados sensíveis e de proteção reforçada da seção 3 — saúde, acessibilidade, emergência, endereço e condição social — somente com consentimento específico e em destaque (art. 11, I, da LGPD), para adaptação da aula, segurança e avaliação de benefício solicitado.",
      "comunicações de marketing (novidades, cursos e ofertas) por WhatsApp ou e-mail somente com o seu opt-in separado e específico para esse fim: matrícula, aula experimental ou conversa sobre aulas não autorizam marketing. Você pode sair a qualquer momento (opt-out), respondendo \"parar\" na conversa, usando o descadastro do e-mail quando houver, ou pelo canal da seção 1, sem custo e sem afetar suas aulas; a saída é registrada para não voltarmos a enviar. Não enviamos marketing direcionado a criança ou adolescente, nem usamos dados de menor para oferta, e não vendemos nem cedemos listas de contatos. Avisos necessários do serviço (horário, falta, pagamento, segurança e prazo) não são marketing e continuam enquanto houver vínculo.",
      "decisões automatizadas: nenhum aluno é aprovado, reprovado, certificado ou excluído só por decisão automática sem revisão do professor. Recursos automáticos de apoio (por exemplo, correção sugerida, pontos, medalhas, ranking, limites antiabuso e alertas de segurança) podem ser revistos por pessoa: se um resultado automático afetar sua nota, acesso, ranking ou certificado, peça revisão humana pelo canal da seção 1 e explicamos os critérios usados e corrigimos o que estiver errado (art. 20 da LGPD). Não fazemos perfilamento para publicidade.",
    ],
  },
  {
    title: "7. Gravações de áudio (Speaking)",
    paragraphs: [
      "O microfone só é acessado quando você toca em gravar, e o navegador pede a sua permissão. Antes de enviar, você pode ouvir a prévia, regravar ou descartar; a página de treino livre não envia nem salva gravação alguma. Ao tocar em enviar, a gravação e a transcrição, quando houver, ficam guardadas em armazenamento privado.",
      "A gravação enviada só pode ser ouvida por você, pelo professor responsável e pela administração autorizada, por meio de links temporários que expiram; ela não é pública, não é usada para publicidade e não é enviada para serviço externo de análise de voz. A avaliação é do professor: não há nota automática inventada pelo sistema. O professor também pode responder com um áudio de feedback, guardado da mesma forma privada.",
      "Enviar gravação de Speaking depende de consentimento específico e separado da matrícula: ao tocar em enviar pela primeira vez, você confirma esse consentimento, que pode ser revogado a qualquer momento, com a exclusão das gravações. Recusar ou revogar não impede as aulas nem reduz nota: combinamos outra forma de praticar e avaliar a fala. O mesmo vale para gravação de aula ao vivo, que só acontece com consentimento prévio e separado de cada participante (ou do responsável legal, se menor), com finalidade, acesso e prazo de guarda informados antes.",
      "Você pode excluir suas gravações no histórico da atividade de Speaking ou pedir a exclusão pelo canal de privacidade. Para aluno menor de idade, o envio de gravações depende de autorização específica e separada do responsável legal (seção 9). Em exportação CSV/planilha de notas, pode sair apenas o registro acadêmico da atividade (título, nota/status, data e feedback do professor); a gravação em si e a transcrição não são incluídas nesse arquivo.",
    ],
  },
  {
    title: "8. Com quem os dados são compartilhados",
    paragraphs: [
      "Seus dados nunca são vendidos nem cedidos para publicidade de terceiros. Para o site funcionar, usamos prestadores que tratam dados apenas na medida necessária, cada um conforme a própria política de privacidade:",
    ],
    bullets: [
      "Vercel: hospedagem do site e métricas agregadas de páginas públicas (seção 10);",
      "Neon: banco de dados onde ficam conta, matrículas, progresso e registros acadêmicos;",
      "Supabase: armazenamento de arquivos — áudios de Speaking e certificados em área privada com link temporário; foto de perfil e imagens educacionais acessíveis por link direto, como explicado na seção 2;",
      "Stripe: processamento de pagamentos por cartão e Pix no checkout (seção 5);",
      "Google: apenas se você escolher entrar com a conta Google, para autenticação; vídeos do YouTube só carregam ao seu toque (seção 11);",
      "serviço de envio de e-mail (Resend), somente quando o envio automático estiver ativo: nesse caso, ele recebe nome e e-mail do destinatário, o conteúdo da mensagem do próprio serviço (como avisos e entrega de material comprado) e os metadados técnicos de entrega. Com o envio automático inativo, nenhum dado é enviado ao Resend;",
      "videochamada de aula online pelo WhatsApp ou pelo Google Meet, conforme combinado: a plataforma escolhida trata os dados da conta que você usa nela (nome, foto e telefone ou e-mail, conforme o serviço), sua imagem e voz durante a chamada, o que você escrever no chat ou compartilhar, e metadados técnicos da conexão, tudo conforme a política dela. Não grave nem compartilhe o link da aula sem combinar; gravação de aula só com consentimento prévio e separado de cada participante (seção 7), e você pode manter câmera ou microfone desligados combinando antes como participar;",
      "WhatsApp, Instagram e LinkedIn: somente quando você toca nos links e conversa por lá, nas regras de cada serviço. O que você me envia pelo WhatsApp é usado para atender você e administrar suas aulas.",
    ],
  },
  {
    title: "9. Crianças, adolescentes e o responsável legal",
    paragraphs: [
      "Aluno menor de 18 anos só é matriculado pelo responsável legal, em fluxo próprio: o responsável faz o cadastro, a matrícula e o pagamento, recebe cópia dos Termos e condições e desta política, tem identidade e vínculo confirmados e dá consentimento específico e em destaque para o tratamento dos dados do menor, no melhor interesse dele (art. 14 da LGPD). Sem esse consentimento, a matrícula não é concluída e a conta do menor não é criada.",
      "São autorizações separadas do responsável, recusáveis e revogáveis sem impedir as aulas: conta do menor na área do aluno; envio de textos e gravações de Speaking; gravação de aula ao vivo; e participação no ranking interno, do qual o responsável pode retirar o menor a qualquer momento (opt-out). Na aula presencial, um responsável ou adulto autorizado permanece no local durante toda a aula, sem exceção.",
      "Não direcionamos publicidade a menores nem pedimos ao menor dados além dos necessários para as aulas. O responsável pode, a qualquer momento, pedir acesso aos dados do menor, correção, exportação, exclusão da conta ou esclarecimentos, pelos canais de contato; para proteger o menor, podemos confirmar a identidade e o vínculo de quem pede. Se identificarmos cadastro de menor sem autorização do responsável, a conta pode ser suspensa até a regularização.",
      "Criança (até 12 anos incompletos) e adolescente (de 12 a 18 anos incompletos) não são tratados da mesma forma. Para criança, cadastro, contratação, pagamento e todos os consentimentos são exclusivamente do responsável legal, que acompanha o uso da plataforma; não fazemos contato direto de marketing, não criamos perfil de comportamento e não pedimos à criança dado além do necessário para a aula autorizada. Para adolescente, a matrícula e os consentimentos continuam sendo do responsável legal, mas ouvimos também o adolescente sobre conta, ranking, gravações e exposição do nome, e a privacidade dele é respeitada na medida da idade e da segurança: o responsável mantém acesso e pode revogar autorizações, e nenhum dos dois perde aula por recusar recurso opcional. Para criança e adolescente, vale o mesmo: sem publicidade direcionada, sem perfilamento, sem venda ou cessão de dados e sem marketing (seção 6).",
      "Proteção contra bullying e assédio: fórum, mensagens, comentários e ranking não são espaço para humilhar, ameaçar, expor ou excluir colega. Aluno, responsável ou qualquer pessoa pode denunciar pelo canal da seção 1 (assunto \"Denúncia\"), sem precisar se expor no fórum; a denúncia de menor ou sobre menor é tratada com prioridade, o conteúdo denunciado pode ser ocultado ou removido durante a análise, o responsável legal dos envolvidos é comunicado quando necessário para proteger o menor, e medidas como advertência, perda de acesso ao fórum/ranking ou suspensão da conta podem ser aplicadas a quem agredir, sem retaliação contra quem denunciou de boa-fé. Se a denúncia envolver imagem íntima de menor ou risco à integridade dele, o conteúdo é removido e o caso é encaminhado às autoridades competentes, preservando apenas o registro necessário para essa finalidade.",
    ],
  },
  {
    title: "10. Cookies, armazenamento local e analytics",
    paragraphs: [
      "A tabela abaixo resume o que fica no seu navegador. Não usamos cookies de publicidade nem rastreamento entre sites, e fechar o aviso de cookies não é consentimento para publicidade: só registra que o aviso foi dispensado.",
      "As métricas de navegação e desempenho são do Vercel Web Analytics e Speed Insights e medem, de forma agregada, visualizações das páginas públicas, cliques em botões como WhatsApp e cursos e desempenho das páginas. Esse serviço não usa cookies de publicidade, e a configuração do site exclui as áreas privadas (aluno, professor e administração) e remove parâmetros da URL antes de enviar o evento, para não expor identificadores. A medição agregada não depende do aceite do aviso, mas respeitamos os sinais Do Not Track (DNT) e Global Privacy Control (GPC) do seu navegador: com qualquer um deles ligado, nada é medido — esse é o opt-out da medição. Você também pode bloquear cookies e scripts ou apagar os dados do navegador nas configurações dele, sabendo que isso apaga preferências e pode encerrar sua sessão.",
    ],
    table: {
      caption: "Cookies e armazenamento local usados neste site",
      headers: ["Nome / tipo", "Finalidade", "Duração"],
      rows: [
        ["site-cookie-consent (cookie)", "Registrar que você dispensou o aviso de cookies, para ele não reaparecer a cada visita", "Até 1 ano"],
        ["__Secure-next-auth.session-token em produção (next-auth.session-token fora de produção) — cookie essencial de sessão do NextAuth, protegido (httpOnly)", "Manter você conectado com segurança na área do aluno, do professor ou da administração", "Sessão de até 7 dias, ou até você sair da conta"],
        ["Armazenamento local do navegador (localStorage), como tema claro/escuro/alto contraste, ajustes da área do aluno e rascunhos locais", "Guardar preferências no seu próprio aparelho, sem enviar essas preferências para publicidade", "Até você apagar os dados do navegador"],
        ["Vercel Web Analytics e Speed Insights (medição agregada, sem cookie de publicidade)", "Contar visualizações e cliques em páginas públicas e medir desempenho, com áreas privadas excluídas e parâmetros de URL removidos; desligado com Do Not Track ou Global Privacy Control", "Dados agregados pelo prestador; nada é medido com DNT/GPC ligados"],
      ],
    },
  },
  {
    title: "11. APIs e recursos externos opcionais (opt-in)",
    paragraphs: ["Alguns recursos de estudo consultam serviços externos. O que sai do site em cada caso é o mínimo possível:"],
    bullets: [
      "Revisão automática de texto (LanguageTool): fica desligada por padrão. Mesmo quando ligada no servidor, ela só funciona se você confirmar expressamente o envio naquele texto; nesse caso, somente o trecho confirmado (com limite de tamanho) é enviado ao LanguageTool para apontar possíveis erros. Sem a sua confirmação, nenhum texto sai do site. Não coloque dados pessoais sensíveis no trecho enviado.",
      "Vídeo do YouTube: nada do Google carrega até você tocar para assistir. Ao tocar, o vídeo abre no reprodutor do YouTube (modo de privacidade reforçada) e o Google passa a tratar dados conforme a política dele.",
      "Dicionário ao tocar numa palavra: a consulta pode ir ao OpenDictionary, ao DictionaryAPI ou ao Datamuse (sinônimos e antônimos) ou, como reserva quando o Datamuse não responde, ao ConceptNet, e o conteúdo enviado é somente a palavra consultada — sem seu nome, e-mail, conta, texto da atividade ou qualquer identificador seu. Como em qualquer acesso à internet, o serviço consultado recebe os dados técnicos de conexão necessários para responder, conforme a política dele.",
      "Quiz cultural, frase do dia e imagens licenciadas: o servidor busca esse conteúdo em fontes abertas (Open Trivia Database, Tatoeba e Wikimedia Commons) sem enviar dados seus.",
    ],
  },
  {
    title: "12. Por quanto tempo guardamos (retenção)",
    paragraphs: [
      "Os prazos abaixo são máximos: o dado é eliminado ou anonimizado antes, assim que a finalidade terminar ou você exercer um direito que imponha a eliminação. A única exceção é o que a lei manda conservar (por exemplo, registro fiscal e de pagamento) ou o que for necessário para defesa de direitos em processo ou reclamação em andamento; nesses casos, o dado fica com acesso restrito, só para essa finalidade, e explicamos no seu pedido o que ficou guardado e por quê. Uma rotina automática diária executa os prazos desta tabela (Speaking, contato, logs, exportações internas, certificado e pagamento vencidos e conta encerrada há mais de 12 meses), removendo também os arquivos correspondentes do armazenamento; o que falhar na remoção de arquivo entra em fila e é tentado de novo nos dias seguintes.",
      "Sobre cópias de segurança, sem promessa que ainda não cumprimos: hoje não existe backup externo cifrado fora dos prestadores (banco e armazenamento) — ele depende de senha e destino definidos pelo responsável e está pendente. As cópias que os próprios prestadores mantêm para recuperação seguem os prazos e regras deles, que não controlamos nem prometemos aqui; por isso não afirmamos um prazo de sobrescrita em backup. Quando o backup externo cifrado existir e tiver restauração testada, esta seção será atualizada com o prazo real de retenção dele. A eliminação na base principal e nos arquivos, essa sim, acontece nos prazos desta política.",
    ],
    table: {
      caption: "Prazos máximos de retenção por categoria de dado",
      headers: ["Categoria", "Prazo máximo", "Marco inicial"],
      rows: [
        ["Conta, perfil e contato (nome, e-mail, telefone, foto, CPF opcional)", "Enquanto a conta estiver ativa e por até 12 meses após o encerramento ou a última atividade", "Encerramento da conta ou última atividade"],
        ["Dados acadêmicos (matrícula, frequência, progresso, notas, Writing, feedback)", "Até 2 anos após a conclusão ou o encerramento do curso", "Conclusão ou encerramento do curso"],
        ["Registro mínimo de certificado (nome, curso, carga, data e código de verificação)", "Até 5 anos após a emissão, para verificação de autenticidade", "Emissão do certificado"],
        ["Gravações e transcrições de Speaking e áudios de feedback", "Até a sua exclusão ou 12 meses após o feedback da atividade, o que ocorrer primeiro", "Feedback da atividade"],
        ["Pagamentos e registros fiscais (identificadores e comprovantes recebidos do Stripe/Pix, valores)", "Até 5 anos após a transação", "Data da transação"],
        ["Contato, teste de nível e pedido de aula experimental sem matrícula", "Até 12 meses após o último contato", "Último contato"],
        ["Dados sensíveis e de proteção reforçada (saúde, acessibilidade, emergência, endereço, condição social)", "Somente enquanto durar a finalidade ou o vínculo ativo; eliminação em até 30 dias após o fim da finalidade ou a revogação do consentimento", "Fim da finalidade ou revogação"],
        ["Registros de segurança e eventos administrativos (logs internos)", "Até 12 meses", "Data do registro"],
        ["Registros de acesso à aplicação (Marco Civil da Internet, art. 15)", "6 meses, sob sigilo, fornecidos somente por ordem judicial", "Data do acesso"],
        ["Exportações internas em CSV/planilha (cópia de trabalho do professor/administração)", "Descarte em até 30 dias após o uso ou ao fim da finalidade", "Data da exportação"],
        ["Denúncias e registros de moderação de fórum/comentários", "Até a resolução e por até 12 meses depois, para defesa de direitos e proteção de menores", "Resolução da denúncia"],
        ["Cookie do aviso de cookies e preferências no seu aparelho", "Até 1 ano, ou até você apagar os dados do navegador", "Registro no navegador"],
        ["Dados de aluno menor de idade", "Os mesmos prazos acima, contados do encerramento do vínculo; o responsável pode pedir a eliminação antes, a qualquer momento", "Encerramento do vínculo"],
      ],
    },
  },
  {
    title: "13. Seus direitos: acesso, exportação, correção e exclusão",
    paragraphs: [
      "Na LGPD (art. 18), você pode pedir: confirmação de que tratamos seus dados; acesso a eles; correção de dados incompletos, inexatos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados fora da lei; portabilidade a outro fornecedor; eliminação dos dados tratados com consentimento; informação sobre com quem compartilhamos; informação sobre a possibilidade de não consentir e as consequências; revogação do consentimento; e oposição a tratamento feito sem consentimento em desacordo com a lei. Você também pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).",
      "Como pedir e prazos: use o canal de privacidade da seção 1 (e-mail " + CONTACT_EMAIL + " com assunto \"Privacidade/LGPD\", ou WhatsApp 71 99122-2257 identificando o pedido como de privacidade). Confirmamos o recebimento em até 2 dias úteis e respondemos de forma substantiva em até 15 dias corridos contados do pedido, com a confirmação/acesso em formato simplificado de imediato quando possível e a declaração completa dentro desse prazo. Correção, eliminação, revogação de consentimento e saída do ranking (opt-out) são efetivadas dentro do mesmo prazo, e a resposta indica o que foi feito e, se algo precisar ficar guardado por obrigação legal ou defesa de direitos, o quê e por quê. Para proteger você, podemos confirmar sua identidade antes de entregar ou excluir dados; pedido feito por responsável legal de menor segue o mesmo prazo.",
      "Parte disso você faz direto na plataforma: no seu perfil, o botão Exportar meus dados baixa um arquivo JSON com os dados da sua conta: perfil (identificador, nome, nome social, CPF se você preencheu, e-mail, telefone, localização, bio, foto, papel, situação de aprovação e datas de cadastro e último acesso); matrículas e presença; progresso de aulas; atividades (situação, nota, feedback e datas); tentativas de Speaking (transcrição, notas, feedback e datas) e de Writing (texto, nota, feedback e datas); vocabulário salvo e anotações de aula; lista de desejos; mensagens diretas (enviadas e recebidas, sem identificar a outra pessoa); participações em fórum, comentários em materiais e artigos e avaliações de curso; registros de compra e de pagamento manual (identificador da compra, valor, método e data — nunca número de cartão); fichas de aluno de turma/oferta vinculadas à sua conta; notificações; mensagens de contato enviadas com o seu e-mail; medalhas; pontos, nível e sequência de estudos; e certificados (curso, nível, código e data de emissão). O arquivo não inclui senha nem hash de senha, o áudio das gravações em si, links temporários nem dados de outras pessoas; cada categoria tem um teto de registros por exportação e, se ele for atingido, o próprio arquivo avisa — peça o restante pelo canal de privacidade, nos prazos acima. Por segurança, exportar exige reautenticação recente: informar a senha atual ou confirmar de novo com o Google, conforme o tipo da conta; sessão aberta sozinha não baixa o arquivo, e há limite de tentativas. Guarde o arquivo exportado com o mesmo cuidado dos seus documentos, pois ele reúne seus dados pessoais.",
      "Revisão de decisão automatizada: se resultado automático de apoio (nota sugerida, pontos, ranking, limite antiabuso ou alerta) afetar você, peça revisão humana pelo canal de privacidade (art. 20 da LGPD); respondemos nos prazos acima, explicando os critérios e corrigindo o que estiver errado, sem que a revisão prejudique suas aulas.",
      "Também no perfil, você pode solicitar a exclusão da conta digitando a confirmação pedida e confirmando de novo sua identidade (reautenticação recente, como na exportação). A solicitação não apaga a conta na hora: ela é registrada com número de protocolo e prazos (confirmação em até 2 dias úteis e resposta em até 15 dias corridos, consultáveis na própria plataforma), analisada pela administração, e a conta continua ativa até a exclusão ser efetivada. Antes de efetivar, podemos confirmar sua identidade e verificar se há aula, pagamento ou obrigação pendente. Efetivada a exclusão, apagam-se a conta, o progresso, textos e gravações, mensagens, participações, foto e os arquivos correspondentes; o que a lei exige conservar — registro mínimo de certificado e registro de pagamento/fiscal, pelos prazos da seção 12 — fica minimizado (sem e-mail, CPF, foto ou arquivo do certificado), com acesso restrito e só para essa finalidade, é apagado quando o prazo vencer, e explicamos na resposta o que ficou e por quê. Para os demais pedidos, use o canal de privacidade da seção 1.",
    ],
  },
  {
    title: "14. Segurança, incidentes, Marco Civil da Internet e transferência internacional",
    paragraphs: [
      "Aplicamos medidas como acesso restrito por papel (aluno, professor e administração), senha guardada com hash, CPF mascarado na tela, arquivos privados com links temporários, limite de tentativas em consultas sensíveis e registro de eventos administrativos.",
      "Plano de incidentes: ao identificar um incidente de segurança, contemos o problema, avaliamos quais dados e pessoas foram afetados e registramos internamente data, natureza, dados envolvidos, medidas adotadas e riscos — esse registro é mantido mesmo quando o incidente não precisa ser comunicado. Quando o incidente puder acarretar risco ou dano relevante a você, comunicamos a Autoridade Nacional de Proteção de Dados (ANPD) e as pessoas afetadas em até 3 dias úteis contados da ciência do incidente, com as informações disponíveis naquele momento (dados afetados, riscos, medidas tomadas e canal de contato), complementando a comunicação se surgirem fatos novos, conforme o art. 48 da LGPD e a regulamentação da ANPD. Você também pode relatar suspeita de incidente pelo canal da seção 1.",
      "Registros de acesso e conteúdo de terceiros (Marco Civil da Internet, Lei nº 12.965/2014): os registros de acesso à aplicação são guardados sob sigilo pelo prazo legal de 6 meses (art. 15) e só são fornecidos por ordem judicial. Conteúdo publicado por alunos em fórum, comentários e mensagens é de responsabilidade de quem publica; qualquer pessoa pode denunciar conteúdo ilícito, ofensivo ou que exponha menor pelo canal da seção 1 (assunto \"Denúncia\", indicando página, autor e data, se souber). Analisamos a denúncia, podemos ocultar o conteúdo durante a análise e removemos o que violar a lei ou as regras da plataforma, preservando o registro necessário para defesa de direitos e para as autoridades; conteúdo com imagem íntima divulgado sem consentimento é removido após a notificação da pessoa exposta ou de seu responsável (art. 21), e ordens judiciais de remoção são cumpridas (art. 19). Quem teve conteúdo removido pode pedir esclarecimento e revisão pelo mesmo canal.",
      "Transferência internacional: alguns prestadores citados na seção 8 podem processar dados em servidores fora do Brasil. Não indicamos país ou região que não esteja confirmado no contrato ou no painel do prestador; a transferência é limitada ao necessário para o serviço funcionar e segue as hipóteses e salvaguardas do art. 33 da LGPD e os contratos e políticas desses prestadores. Pelo canal da seção 1, você pode pedir a informação atualizada sobre quais prestadores tratam seus dados e as garantias aplicadas.",
    ],
  },
  {
    title: "15. Mudanças nesta política e contato",
    paragraphs: [
      "Esta política pode ser atualizada quando o serviço mudar de verdade: novo recurso, novo prestador ou nova regra de retenção. A versão vigente fica sempre nesta página, com a data no topo; mudança relevante para alunos ativos também é comunicada pelos canais habituais de contato.",
      "Dúvidas ou pedidos sobre seus dados: canal de privacidade — e-mail " + CONTACT_EMAIL + " com assunto \"Privacidade/LGPD\" ou WhatsApp 71 99122-2257. Veja também a página de Acessibilidade para pedir adaptação de aula ou material.",
    ],
  },
];

export default function PoliticaPrivacidadePage() {
  return (
    <div className="min-h-screen bg-muted/60 px-4 pb-16 pt-10 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-10">
        <div>
          <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline dark:text-brand-300">
            <ArrowLeft size={16} /> Voltar para a página inicial
          </Link>
          <PageHeader
            kicker="Transparência e Segurança"
            title="Política de Privacidade"
            lede="Anderson Palafoz — Professor de Inglês. Última atualização: 26 de dezembro de 2026."
          />
        </div>

        <div className="surface-card p-6 sm:p-10">
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.title} className="space-y-3">
                <h2 className="text-2xl font-bold text-foreground">{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 48)} className="text-base leading-7 text-muted-foreground">{paragraph}</p>
                ))}
                {section.table ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[36rem] border-collapse text-left text-base leading-7 text-muted-foreground">
                      <caption className="pb-2 text-left font-semibold text-foreground">{section.table.caption}</caption>
                      <thead>
                        <tr>
                          {section.table.headers.map((header) => (
                            <th key={header} scope="col" className="border-b-2 border-border px-3 py-2 font-bold text-foreground">{header}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row) => (
                          <tr key={row[0]}>
                            {row.map((cell, index) =>
                              index === 0 ? (
                                <th key={cell} scope="row" className="border-b border-border px-3 py-2 align-top font-semibold text-foreground">{cell}</th>
                              ) : (
                                <td key={cell} className="border-b border-border px-3 py-2 align-top">{cell}</td>
                              ),
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
                {section.bullets ? (
                  <ul className="list-disc space-y-2 pl-6 text-base leading-7 text-muted-foreground">
                    {section.bullets.map((item) => (
                      <li key={item.slice(0, 48)}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>
        </div>

        <p className="text-base leading-7 text-muted-foreground">
          Dúvidas sobre seus dados? Fale pela{" "}
          <Link href="/contato" className="font-bold text-primary hover:underline dark:text-brand-300">página de contato</Link>, pelo{" "}
          <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-primary hover:underline dark:text-brand-300">WhatsApp</a>{" "}
          ou pelo e-mail{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-bold text-primary hover:underline dark:text-brand-300">{CONTACT_EMAIL}</a>.
          Veja também os <Link href="/termos" className="font-bold text-primary hover:underline dark:text-brand-300">termos e condições</Link> e a <Link href="/acessibilidade" className="font-bold text-primary hover:underline dark:text-brand-300">declaração de acessibilidade</Link>.
        </p>
      </div>
    </div>
  );
}
