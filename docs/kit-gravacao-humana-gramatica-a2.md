# Kit de gravação humana — Gramática A2 (Ana e Carlos)

Objetivo: substituir os 12 áudios e 12 vídeos sintéticos (flite) por gravação humana vendável. Enquanto não gravar, áudio/vídeo ficam fora da visão do aluno (lib/midia-humana.ts).

## Como gravar (Galaxy A14 serve)

1. Ambiente silencioso, celular a ~20 cm da boca, modo avião. Grave uma aula por arquivo, sem pressa, pausa de 1 segundo entre falas.
2. Anderson faz o Carlos. A Ana: segunda voz humana com termo assinado (modelo abaixo) — ou Anderson lê as duas com pausa maior e a edição separa; preferível segunda voz real.
3. Nomear: `aula-01-humano.mp3` … `aula-12-humano.mp3` (ou .m4a/.wav do gravador; conversão para MP3 mono 64–96 kbps na edição).
4. Vídeo: Anderson falando para a câmera (horizontal, luz de frente) apresentando o diagrama da aula, ou só o áudio humano sobre o diagrama atual. Sem rosto gerado, sem voz sintética.
5. Entrega: subir pela página superadmin da Gramática A2 / rota de mídia nos mesmos objectPath `gramatica-a2/audio/aula-NN.mp3` e `gramatica-a2/video/aula-NN.mp4` — ou com sufixo `-humano` e atualizar a referência da aula. Depois atualizar `lib/gramatica-a2-registro-midia.json` (fonte: gravação humana, autor, data, bytes, sha256) e retirar o caminho de `isPendingHumanReplacement`.

## Termo curto para a segunda voz (assinar antes de publicar)

> Eu, [nome completo, CPF], autorizo Anderson Palafoz a gravar, editar e usar minha voz (e imagem, se houver) nas aulas do curso Gramática A2 e em sua divulgação, por prazo indeterminado, em mídia digital, de forma gratuita / pelo valor de R$ [ ], podendo o material ser vendido como parte do curso. Não autorizo uso da minha voz para treinar IA nem clonagem de voz. Local, data e assinatura: ______

## Roteiros (diálogos atuais, 6 falas por aula)


### Aula 1 — Subject + verb + object; verb be x action verbs

- **Ana:** Hello! I am Ana. I am a student.
- **Carlos:** Hi, Ana. I am Carlos. I work in a shop.
- **Ana:** Do you live near here?
- **Carlos:** Yes, I live in this neighborhood. And you?
- **Ana:** I live far from here, but I study near the shop.
- **Carlos:** Great. We speak English in my shop every day.

### Aula 2 — Present simple + frequency adverbs (always, usually, sometimes, never)

- **Ana:** What time do you usually wake up, Carlos?
- **Carlos:** I usually wake up at six. I always drink coffee.
- **Ana:** I never drink coffee. I sometimes drink tea.
- **Carlos:** Do you take the bus to school?
- **Ana:** Yes, I take the bus every day. And you?
- **Carlos:** I walk to work. The shop is near my house.

### Aula 3 — Present continuous for now; present simple for routine

- **Ana:** Hi, Carlos! What are you doing now?
- **Carlos:** I am working in the shop. We are very busy today.
- **Ana:** Do you usually work on Saturdays?
- **Carlos:** Yes, I work every Saturday. And you? Are you studying now?
- **Ana:** Yes, I am studying English at home.
- **Carlos:** Great. I am learning English at work every day.

### Aula 4 — Past simple regular/irregular; yesterday, last night, ago

- **Ana:** Hi, Carlos. How was your weekend?
- **Carlos:** It was good. I visited my mother on Sunday.
- **Ana:** Did you cook lunch there?
- **Carlos:** Yes, we cooked together and watched a film.
- **Ana:** I went to the beach yesterday. The water was warm.
- **Carlos:** Nice! I did not go to the beach last month.

### Aula 5 — Past continuous + when/while; background and interruption

- **Ana:** You look tired, Carlos. What happened?
- **Carlos:** I was walking home when the rain started.
- **Ana:** Oh no. Were you carrying an umbrella?
- **Carlos:** No. While I was running to the bus stop, my shoes got wet.
- **Ana:** I was cooking dinner at that moment. The lights went out twice.
- **Carlos:** It was a difficult night, but we are fine now.

### Aula 6 — Comparatives and superlatives; than; as...as

- **Ana:** Carlos, is the bus or the metro faster here?
- **Carlos:** The metro is faster, but the bus is cheaper.
- **Ana:** My neighborhood is quieter than the center.
- **Carlos:** Yes, and the food there is the best in the city.
- **Ana:** I think studying in the morning is better than at night.
- **Carlos:** For me, night is more comfortable. I work all day.

### Aula 7 — Going to for plans; will for decisions, offers and predictions

- **Ana:** What are you going to do this weekend, Carlos?
- **Carlos:** I am going to visit my mother. We are going to cook together.
- **Ana:** Nice. I am going to study English on Saturday morning.
- **Carlos:** Do you want help with your homework? I will practice with you.
- **Ana:** Thank you! I think we will speak better soon.
- **Carlos:** Yes. Next month, we are going to have a conversation class.

### Aula 8 — Can/could, should, must, have to

- **Ana:** Carlos, I have a headache. I cannot study today.
- **Carlos:** You should rest and drink water. You should not use your phone now.
- **Ana:** But I have to finish my homework tonight.
- **Carlos:** You can finish it tomorrow morning. Could you talk to your teacher?
- **Ana:** Yes, I can. Thank you for the advice.
- **Carlos:** No problem. You must take care of your health.

### Aula 9 — Countable/uncountable; some/any; much/many/a lot of; how much/how many

- **Ana:** Good morning. Do you have any fresh bread?
- **Carlos:** Yes, we have some bread and a lot of fruit today.
- **Ana:** How many bananas can I take for ten reais?
- **Carlos:** You can take six bananas. Do you need any milk?
- **Ana:** No, thanks. We have a lot of milk at home.
- **Carlos:** Okay. How much rice do you want, one kilo?

### Aula 10 — Prepositions of time/place; giving directions

- **Ana:** Excuse me, where is the pharmacy, please?
- **Carlos:** Go straight on this street and turn right at the corner.
- **Ana:** Is it far from here?
- **Carlos:** No, it is next to the bank, in front of the market.
- **Ana:** What time does it open on Sundays?
- **Carlos:** It opens at eight in the morning.

### Aula 11 — Present perfect ever/never/already/yet; x past simple

- **Ana:** Carlos, have you ever traveled by plane?
- **Carlos:** No, I have never traveled by plane. And you?
- **Ana:** I have flown twice. I went to São Paulo in 2023.
- **Carlos:** Have you already visited the historic center here?
- **Ana:** Yes, I have. I have taken many photos there.
- **Carlos:** I have not visited it yet. Let us go together one day.

### Aula 12 — Connectors and/but/because/so/first/then/finally; course review presentation

- **Ana:** Carlos, tell me about your English this year.
- **Carlos:** First, I was shy. Then I practiced at the shop every day.
- **Ana:** And now?
- **Carlos:** Now I speak with customers because I am not afraid. I have learned many words.
- **Ana:** What are you going to do next?
- **Carlos:** Finally, I am going to take a conversation course, so I will speak even better.
