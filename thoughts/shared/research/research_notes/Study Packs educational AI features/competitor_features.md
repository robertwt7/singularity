# Competitor feature teardown: AI study and educational-content tools (as of 2026-12-14)

Scope note: about 25 searches and fetches. Primary sources (Google Workspace blog, Google Keyword blog, Kahoot support, SEC filings, Anki forum, TechCrunch) are marked as such. Much pricing and sentiment data comes from third-party review/affiliate blogs that disagree with each other; these are flagged. Items older than 2026 are marked **[older: date]**.

## 1. NotebookLM (renamed Gemini Notebook in July 2026): what it does now and its limits

### Takeaway
NotebookLM / Gemini Notebook is the most complete "sources in, many formats out" study product: grounded chat with citations, Audio/Video Overviews, slides, infographics, mind maps, reports, flashcards and quizzes (with saved progress since March 2026), a Socratic Learning Guide and Deep Research. Its constraints are a required Google account, 18+ gating on its flashiest outputs, no Anki export, no spaced repetition, and public sharing that still requires viewers to sign in with Google and is disabled for Education accounts.

### Cited Findings
**Feature timeline (official announcements unless noted)**
- **[older: 2025-09-08]** Flashcards and quizzes generated from your sources, with customizable topic and difficulty and sets shareable by link. "Explain" gives an overview with "citations pointing back to the original source material". Learning Guide "asks probing, open-ended questions" and breaks problems into steps ("like having a personal tutor for your sources"). OpenStax textbook notebooks. Audio Overview formats Brief, Critique and Debate. Canvas/Schoology assignment via Gemini LTI. — [Google blog: 6 NotebookLM features to help students learn](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-student-features/)
- In that post, citations appear only in "explain" responses, not on each card. — [Google blog](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-student-features/)
- **[older: 2025]** Oct 2025: Video Overviews got six visual styles and a "Brief" format. Nov 2025: customizable flashcards/quizzes on mobile, and Deep Research builds multi-page reports and recommends sources. Dec 2025: Data Tables export to Sheets. — [notebooklm-guide.com changelog (third-party compilation of official posts)](https://notebooklm-guide.com/notebooklm-updates/)
- **2026-03-20 (official):** Flashcards/quizzes now save progress across sessions. Users can mark "Got it"/"Missed it", shuffle, rerun missed cards and delete cards (web and mobile, all users). Also added: EPUB sources, PPTX export of slide decks, slide revisions, ten infographic styles, saved private chat history, and "artifacts from chat" (turn a chat into an Audio/Video Overview or report). — [Google Workspace Updates blog](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html)
- Cinematic Video Overviews are English-only and paid (Google AI Pro/Ultra, Workspace Business/Enterprise, Education add-ons). Slide revisions, cinematic video and infographic styles are stated as **18+ only**. — [Google Workspace Updates blog](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html)
- 2026: Gemini app gets Notebooks (Apr 8). Classroom personal class notebooks for higher-ed students 18+ (Apr 27). Docs/Sheets/Slides sources auto-refresh and Schoology import (May 26). Agentic research and code execution (Jun 8, Ultra first). "Study Notebooks" in Gemini (Jun 25, 18+ personal accounts first). **Renamed Gemini Notebook (Jul 16)**, app moving to notebook.google.com. Notebooks in Search AI Mode in 180+ countries, excluding the EEA (Aug 19). — [notebooklm-guide.com changelog](https://notebooklm-guide.com/notebooklm-updates/)
- **2026-09-15 study-tools update:** new quiz formats (short answer, multiple select, fill-in-the-blank), 60-second Short Video Overviews, interactive learning overviews, a mobile audio recorder, mobile real-time voice conversation with a notebook (Ultra first), and student offers for AI Pro/Plus (redeem by Dec 31, 2026). — [notebooklm-guide.com changelog](https://notebooklm-guide.com/notebooklm-updates/); [TeacherCast](https://teachercast.net/news/gemini-notebook-updates/)
- Short Video Overviews are reported in 80+ languages. — [search summary of TeacherCast / Glasp](https://glasp.co/articles/notebooklm-2026) (secondary)

**Limits**
- Sources per notebook: Standard (free) 50, Plus 100, Pro 300, Ultra 500. Google says the limits are "subject to change". — [Google Help: Upgrade NotebookLM](https://support.google.com/notebooklm/answer/16213268?hl=en); a third party says some limits changed in Sept 2026, which is unverified ([fast.io](https://fast.io/resources/notebooklm-limits/))
- Education Plus / Teaching & Learning add-on customers got higher source, chat, study-tool and media limits (Apr 2026). — [Workspace Updates](https://workspaceupdates.googleblog.com/2026/04/expanded-notebooklm-capabilities-for-Education-Plus-and-Teaching-and-Learning-add-on-customers.html)
- **Sharing:** public links let "anyone with a Google account" view and chat, but viewers cannot edit sources. Public sharing is **disabled for Workspace Enterprise and Education accounts**. — [Google Help: public notebooks](https://support.google.com/notebooklm/answer/16322204?hl=en); [Google blog: public notebooks [older: 2025-06]](https://blog.google/technology/google-labs/notebooklm-public-notebooks/)
- In shared notebooks, chat is private to each user. — [Workspace Updates](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html)
- Full notebook copying (Aug 2026) does not copy chat history or notes. — [notebooklm-guide.com](https://notebooklm-guide.com/notebooklm-updates/)

**Complaints**
- No official Anki export. A GitHub feature request asks for CSV/Anki export because learners copy cards by hand, and third-party exporters have appeared. — [OpenNotebookLM issue #180](https://github.com/tom1030507/OpenNotebookLM/issues/180); [notebookbloom](https://notebookbloom.com/blog/notebooklm-flashcards-to-anki/); [myquizgpt exporter](https://myquizgpt.com/notebooklm-flashcard-exporter)
- Cards reportedly don't show which source each answer came from. Sources disagree on whether CSV export exists. — [notelyn "Why NotebookLM flashcards suck" (competitor blog)](https://www.notelyn.com/blog/notebooklm-flashcards-suck)
- No built-in spaced repetition. March 2026 added saved progress and "rerun missed", but no scheduling. — [notelyn](https://www.notelyn.com/blog/notebooklm-flashcards-suck); [Workspace Updates](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html)

### Inferences
- NotebookLM has made "upload, then flashcards/quiz/podcast/video" a commodity, and it is free. Singularity cannot win on format count. The openings are the things NotebookLM structurally avoids: no sign-in at all, per-question page citations on every card, real spaced repetition, multiplayer play, and under-18 and Education-account users, who lose public sharing and the 18+ features.
- Google is folding Notebook into Gemini, Search and Classroom. Expect distribution, not features, to be its moat.

### Gaps
- Exact free-tier daily caps on Audio/Video Overviews and quizzes for late 2026 are not confirmed from Google.
- The "Gemini Notebook" rename comes from a third-party changelog that cites official posts. I did not fetch Google's rename post directly.
- No data on NotebookLM quiz quality or hallucination rates.

## 2. Flashcard and study-set apps: Quizlet, Knowt, Turbo AI, StudyFetch, Gizmo, Revisely, Anki/AnkiHub, RemNote, Brainscape

### Takeaway
The category splits into (a) legacy set libraries with SEO moats and paywalls (Quizlet), (b) "free Quizlet" challengers that grew by un-paywalling Learn mode and importing Quizlet sets (Knowt), (c) TikTok-grown "upload lecture → notes/flashcards/quiz" subscription apps priced at $10–25/month (Turbo AI, StudyFetch, Gizmo), and (d) the spaced-repetition purists (Anki, now stewarded by AnkiHub). All of them need an account, and none advertises per-question page citations.

### Cited Findings
**Quizlet**
- Plus is about $7.99/month or $35.99/year, and Plus Unlimited about $9.99/month or $44.99/year (third-party, checked Sept–Nov 2026). One source reports $44.99/year for Plus on the US App Store, Nov 2026. — [frontdeskreview](https://frontdeskreview.com/software/ai-study-tools/quizlet/); [longtermemory](https://longtermemory.com/b/is-quizlet-plus-worth-it/); [aiflowreview](https://aiflowreview.com/quizlet-plus-worth/)
- Free Learn is capped at a few daily rounds. Plus has monthly caps (about 20 Learn rounds, 3 practice tests, 3 textbook solutions) and Plus Unlimited removes them. Magic Notes and other AI tools are paid. — [aiflowreview](https://aiflowreview.com/quizlet-plus-worth/); [myengineeringbuddy](https://www.myengineeringbuddy.com/blog/quizlet-reviews-alternatives-pricing-offerings/)
- Q-Chat launched in Mar 2023 on the ChatGPT API. **[older]** Its status in 2026 is disputed: one guide says roundups still listing Q-Chat are wrong (i.e. it is discontinued), and another lists it as current. — [Wikipedia](https://en.wikipedia.org/wiki/Quizlet); [theairankings](https://theairankings.com/best-ai-flashcard-generators/)
- Quizlet Live (team matching game) dates from 2016. The 2025 "Course-Powered Quizlet" turns user notes into study guides. Quizlet **acquired Coconote** (audio/video → study materials) in **Feb 2026** and added a **ChatGPT integration in Mar 2026**. — [Wikipedia](https://en.wikipedia.org/wiki/Quizlet)
- quizlet.com ranked #5 among US education websites in Oct 2026, behind instructure.com at #1. — [Similarweb US education ranking](https://www.similarweb.com/top-websites/united-states/science-and-education/education/)
- **[older: 2021]** 60M+ MAU and 500M+ user-generated sets. — [Wikipedia](https://en.wikipedia.org/wiki/Quizlet)

**Knowt**
- Free Basic plan with ads, unlimited sets and live collaboration. Learn mode, practice tests, matching and spaced repetition are free. Ultra (AI features) costs $24.99/month or $149.99/year (Oct 2026), with another source giving $95.99/year. — [forasoft](https://www.forasoft.com/blog/article/ai-tools-creating-study-guides); [Knowt teachers page](https://tpv1.knowt.com/teachers); [fiveable](https://fiveable.me/knowt-vs-quizlet)
- One-click Quizlet import via a Chrome extension, plus AI notes and flashcards from lecture videos and PDFs/PPTs. — [Chrome Web Store](https://chromewebstore.google.com/detail/knowt-quizlet-import-ai-n/akegecpdcdbkjioddaingaedacjgfjhm?hl=en); [knowt.com free-quizlet-alternative](https://knowt.com/free-quizlet-alternative)
- Grew past 5M users "by offering what Quizlet locked away". This claim comes from a competitor/vendor blog. — [dev.to](https://dev.to/brainrash_edu/free-unlimited-flashcards-why-students-are-switching-from-quizlet-5ec)
- Trustpilot complaints centre on ads ("bombard your page with ads") and paywalls, not accuracy. Some reviewers praise note-to-flashcard. — [Trustpilot Knowt](https://nz.trustpilot.com/review/knowt.io)

**Turbo AI (TurboLearn)**
- **[older: 2025-10]** About 5M users, eight-figure ARR, about 20k new users/day and profitable. Built by two 20-year-old dropouts and launched early 2024. — [TechCrunch](https://techcrunch.com/2025/10/23/20-year-old-dropouts-built-ai-notetaker-turbo-ai-to-5-million-users)
- Reported $13M revenue with a 10-person team on $750k raised. Whether that figure is lifetime or annual is disputed. — [letsdatascience (via Business Insider)](https://letsdatascience.com/news/founders-scale-ai-study-app-to-13m-revenue-41e281e9)
- Growth came from TikTok: founders paid creators about $5/video plus virality bonuses. — [letsdatascience](https://letsdatascience.com/news/founders-scale-ai-study-app-to-13m-revenue-41e281e9); [StarterStory](https://www.starterstory.com/turbolearn-ai-breakdown)
- Pricing is about $20/month or $120/year per Turbo's own blog (checked Dec 2026). The App Store shows $14.99 and $19.99/month options, and there is a free tier. — [forasoft roundup](https://www.forasoft.com/blog/article/ai-tools-creating-study-guides); [mindomax](https://www.mindomax.com/turbolearn-alternatives)

**StudyFetch**
- Premium is about $19.99/month or $96/year (iOS App Store). The company's site blocks automated access to pricing. Often described as the closest all-in-one alternative to Turbo (lecture recording → material). — [forasoft](https://www.forasoft.com/blog/article/ai-tools-creating-study-guides); [notibo](https://notibo.net/blog/turbo-ai-alternative)

**Gizmo**
- Inputs: PDFs, notes, photos, lecture recordings, YouTube, PPT, and **Quizlet/Anki import**. Spaced-repetition scheduling, an AI tutor, **Gizmo Live multiplayer**, XP/streaks/leagues, **"lives"** (free: 15 daily lives, 10 AI quizzes/day), and a library of 1M+ public decks. — [Google Play](https://play.google.com/store/apps/details?id=ai.saveall.app&hl=en_GB); [fruitpunch review](https://fruitpunch.ai/review/gizmo); [easygrader](https://www.easygrader.net/blog/gizmo-ai/)
- Premium is about $13.99/week or about $2.99/week billed annually. Another source gives $4.99/month. — [forasoft](https://www.forasoft.com/blog/article/ai-tools-creating-study-guides)

**Anki / AnkiHub**
- AnkiHub announced "Anki's Growing Up": Damien Elmes joins AnkiHub full-time, with "zero planned changes to the revenue model". Desktop stays free and open source, and sync stays free, funded by the iOS app. Community worries about data and control appear in the thread. — [Anki forum (primary)](https://forums.ankiweb.net/t/ankis-growing-up/68610)
- A third party frames this as AnkiHub taking over business operations and stewardship, Feb 2–3, 2026. — [byteiota](https://byteiota.com/?p=9095)
- FSRS became the default scheduler in 2024 **[older]**. The forum asks about FSRS-7 integration. AnkiHub reportedly added AI card generation from lecture PDFs in 2025 (single secondary source). — [youngju.dev](https://www.youngju.dev/blog/culture/2026-05-16-ai-spaced-repetition-memory-apps-2026-anki-ankihub-remnote-supermemo-quizlet-ai-mochi-cards-brainscape-classcard-memrise-deep-dive.en); [Anki FSRS forum](https://forums.ankiweb.net/c/anki/fsrs/19?page=1)
- Anki is "the strongest free choice for long-term memorization" but has a steeper learning curve. — [RemNote blog (competitor)](https://www.remnote.com/blog/best-quizlet-alternatives)

### Inferences
- The proven wedge against incumbents is **making the paywalled study mode free plus one-click import** (Knowt vs Quizlet). For Singularity: free, no-login spaced repetition, plus Quizlet/Anki import, removes switching cost.
- Gizmo already combines AI generation, SRS, multiplayer and gamification. It is the closest feature analogue to Study Packs, but it is account-based and app-first, with lives as a monetization gate.
- None of these advertise "every question cited to source page", so verifiability is unclaimed territory.

### Gaps
- **Revisely, RemNote and Brainscape:** no 2026 primary or secondary sources were returned. Their current AI features and pricing are unverified. (General knowledge, not verified this session: RemNote combines notes and SRS with AI flashcards and PDF annotation, and Brainscape uses confidence-based repetition with AI deck creation.)
- No independent accuracy benchmarks for any of these AI generators.
- Quizlet Blast is not covered by any source found.

## 3. Live classroom games: Wayground (ex-Quizizz), Kahoot, Blooket, Gimkit

### Takeaway
Teacher-hosted live games have the strongest no-account play pattern (PIN/link/QR, nickname, play). They all now generate quizzes from PDFs with AI. Free tiers cap players and saved activities, and AI is mostly paid. They are teacher-driven, not "student brings own notes, challenges classmates".

### Cited Findings
- Kahoot players "usually" need no account. They join at kahoot.it with a PIN, a direct link or a QR code. The host can require sign-in via "Player identifier". — [Kahoot support: How to join](https://support.kahoot.com/hc/articles/360039890713); [Kahoot support: free as participant](https://support.kahoot.com/hc/en-us/articles/4409807867539)
- Kahoot AI builds full quizzes or single questions from a topic, PDF or web link. Uploads are "processed transiently… not stored or used to train". — [Kahoot support: AI tools](https://support.kahoot.com/hc/en-us/articles/17152945038355-How-to-use-Kahoot-AI-tools)
- Free-tier PDF reading is disputed: one guide says 3 pages, another says desktop supports up to 154 pages. Plans run about $36–$228/year (Aug 2026). — [aiteacherhacks](https://aiteacherhacks.com/how-to-use-kahoot-ai-features-teachers/); [kahoots.it guide](https://kahoots.it.com/how-to-use-kahoot-ai/)
- Kahoot's free cap is reported as 40 players for K-12 teachers. One FAQ says 10. — [mindomax](https://www.mindomax.com/kahoot-alternatives)
- Wayground is the renamed Quizizz, with AI activities generated from uploads. Free caps are reported as 100 participants and 20 saved activities, with school/district plans by quote. — [classcortex](https://classcortex.com/blog/quizizz-alternative); [pdfquiz](https://pdfquiz.com/best-ai-quiz-generator)
- Blooket's free plan allows 60 players per game, Plus allows 300, and free homework assignments last at most 14 days. blooket.com is in Similarweb's global top-10 education sites (Nov 2026). — [blooketapp](https://blooketapp.com/blooket-alternatives/); [Similarweb education ranking](https://www.similarweb.com/top-websites/science-and-education/education/)
- Gimkit Pro costs $59.88/year or $14.99/month. Only about 3 game modes are free at a time (rotating). Player-cap claims conflict. Gimkit has an AI quiz generator. — [firmcritics](https://www.firmcritics.com/review/gimkit/); [mentimeter](https://www.mentimeter.com/blog/education/kahoot-alternatives)

### Inferences
- These games prove that **no-account join plus a live leaderboard** is the accepted classroom norm. A student-initiated version, where anyone makes a pack from their notes and drops a link in the group chat, is not what they are built for, because hosting needs a teacher account and free caps limit size.
- Singularity's existing challenge links and leaderboards map directly onto this pattern without a host account.

### Gaps
- Wayground's 2026 AI feature list and Kahoot! Learning Apps (Kahoot's consumer study apps) were not confirmed from primary sources.
- Whether Wayground and Blooket allow fully anonymous join could not be confirmed (Kahoot only).

## 4. Tutors, solvers, listen-to-notes, and the engagement benchmark: ChatGPT Study Mode, Claude learning mode, Gemini Guided Learning, Khanmigo, Photomath/Gauth/Brainly, Speechify/ElevenReader, Duolingo

### Takeaway
General chatbots now ship free Socratic "study" modes. These are tutoring-only, with no SRS, no shareable packs and no grounding in a course PDF beyond chat uploads. Camera solvers own "photograph a worksheet" but are answer-oriented. Listen tools charge about $11–29/month for TTS of notes. Duolingo shows what daily habit loops achieve at scale.

### Cited Findings
- **ChatGPT Study Mode** launched July 2025 **[older]**. OpenAI's help page lists it for Free/Plus/Team/Enterprise/Edu, with entry via @study, the + menu or chatgpt.com/studymode, and not in Temporary Chats, GPTs or Projects. From about April 2026 many users reported the menu option disappearing, with no OpenAI announcement. — [notesmakr (vendor blog; help article seen only via search index)](https://notesmakr.com/blog/chatgpt-study-mode)
- Study Mode uses normal chat limits, and is described as the most quiz-oriented of the three chatbot modes. — [acenow](https://www.acenow.app/blog/chatgpt-study-mode-vs-claude-learning-mode-vs-gemini-guided-learning/); [bitcritiq](https://bitcritiq.com/ai-study-modes-compared/)
- **Claude learning mode:** introduced with Claude for Education and Socratic in style. Availability to all users is disputed: one source gives an all-users date of Aug 14, 2025, and another says it is university plans only. Claude requires users to be 18+. — [getlykke](https://www.getlykke.com/blog/chatgpt-study-mode-vs-claude-learning-mode); [effortlessmath](https://www.effortlessmath.com/blog/chatgpt-study-mode/); [notesmakr](https://notesmakr.com/blog/chatgpt-study-mode)
- **Gemini Guided Learning** runs on LearnLM, breaks topics into steps, and adds images, videos and quizzes. Classroom integration generates quizzes and flashcards from class materials. — [aicompetence](https://aicompetence.org/best-ai-tutors/); [glasp](https://glasp.co/articles/ai-study-modes-compared)
- No independent controlled study compares learning outcomes across the three. — [search synthesis; none found]
- **Khanmigo** costs $4/month or $44/year for learners and families, is free for teachers, and guides rather than giving answers. — [taskade](https://www.taskade.com/blog/ai-homework-helpers); [brighterly](https://brighterly.com/blog/apps-to-help-with-homework/)
- **Gauth Plus** is about $11.99/month or $99.99/year, with a limited free tier. **Photomath** has a free Basic tier and Plus at $9.99/month or $69.99/year. **Brainly Plus** is $9.99/month or $39.99/year, and Brainly Tutor (human) is $29.99/month. All prices are third-party and conflicting. — [taskade](https://www.taskade.com/blog/ai-homework-helpers); [theexpertranking](https://theexpertranking.com/education/best-ai-for-homework/)
- **Speechify** free tier offers robotic voices up to 1.5x. Premium is $29/month or $138.96/year (Apr 2026), with a 50% student discount. **ElevenReader** gives 10 free hours/month and $11/month paid, accepts PDF/Word/ePub/web input, and has no student discount. — [dev.to Speechify pricing](https://dev.to/techsifted/speechify-pricing-2026-free-vs-premium-vs-unlimited-what-you-actually-get-4hel); [academy.techpresso](https://academy.techpresso.co/reviews/is-elevenreader-worth-it); [audeus](https://www.audeus.com/product-reviews/elevenreader-vs-speechify)
- **Duolingo Q3 2026:** 64.9M DAU (+29% YoY), 153.1M MAU, 13.1M paid subscribers and $309.0M revenue (+14%). DAU growth accelerated from 21% to 23% to 29% across Q1–Q3. — [Duolingo 8-K Q3 FY26 shareholder letter](https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069474/q3fy26duolingo9-30x26share.htm); [10-Q](https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069692/duol-20260930.htm)
- Web traffic in Oct 2026: chatgpt.com 6.05B visits, Gemini 2.64B and Claude 1.25B. — [Similarweb via search summary](https://www.similarweb.com/blog/research/market-research/most-visited-websites-usa/)

### Inferences
- Chatbot study modes are free and huge but lack persistence (decks, schedules), artifacts you can share, and leaderboards. Study Packs can sit "after the chat", turning material into something you drill and share.
- Duolingo's DAU/MAU ratio (about 42%) is the bar for habit design: streaks and daily goals drive the loop. Per-browser SRS history with a daily "due" count is the cheapest version of this.
- Camera solvers answer a problem. Nobody uses the camera to *test* a student (e.g. photograph a worksheet, get a quiz on it, answer by voice or gesture). This is Singularity's native strength.

### Gaps
- Whether ChatGPT Study Mode was formally changed or retired in 2026 is unconfirmed (user reports only).
- Gauth/Photomath/Brainly 2026 feature changes were not found. Pricing is from blogs only.
- Kahoot! Learning Apps (including Duolingo-style math/reading apps) were not covered by sources found.

## 5. Formats beyond flashcards and quizzes

### Takeaway
The format frontier has moved to generated media (two-host podcasts, cinematic and short video explainers, slides, infographics, mind maps), Socratic tutor chat and voice conversation. Oral-exam practice, essay feedback against a rubric, and simulations are thin or absent in consumer study tools.

### Cited Findings
- **Podcasts:** NotebookLM Audio Overviews in Deep Dive, Brief, Critique and Debate formats. — [Google blog [older: 2025-09]](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-student-features/)
- **Video explainers:** NotebookLM Video Overviews with styles and a Brief format (Oct 2025), Cinematic (Mar 2026, paid, English, 18+), and 60-second Shorts (Sept 2026). — [Workspace Updates](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html); [notebooklm-guide](https://notebooklm-guide.com/notebooklm-updates/)
- **Slides/infographics/tables:** slide decks with revisions and PPTX export, ten infographic styles, Data Tables. — [Workspace Updates](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html)
- **Interactive learning overviews and voice chat with a notebook:** Sept 2026, Ultra first for voice. — [notebooklm-guide](https://notebooklm-guide.com/notebooklm-updates/)
- **Tutor chat:** Learning Guide, ChatGPT Study Mode, Claude learning mode, Gemini Guided Learning, Khanmigo, Gizmo AI Tutor, and Knowt's AI voice tutor (paid, per one source). — sources in sections 1, 2, 4; [fiveable](https://fiveable.me/knowt-vs-quizlet)
- **Lecture capture → notes:** Turbo AI, StudyFetch, Knowt, Quizlet (via Coconote), and NotebookLM's mobile audio recorder. — [TechCrunch](https://techcrunch.com/2025/10/23/20-year-old-dropouts-built-ai-notetaker-turbo-ai-to-5-million-users); [Wikipedia Quizlet](https://en.wikipedia.org/wiki/Quizlet); [notebooklm-guide](https://notebooklm-guide.com/notebooklm-updates/)
- **Live multiplayer class games:** Kahoot, Wayground, Blooket, Gimkit, Quizlet Live and Gizmo Live. — section 3; [fruitpunch](https://fruitpunch.ai/review/gizmo)
- **Teacher dashboards/LMS:** NotebookLM via Canvas/Schoology LTI and Classroom. Wayground/Kahoot district plans. — [Google blog](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-student-features/); [classcortex](https://classcortex.com/blog/quizizz-alternative)

### Inferences
- An **oral exam** (the AI asks a question aloud, the student answers by voice, and the answer is graded against the cited source page) fits Singularity's existing STT/TTS stack and Speaking Coach. No surveyed consumer tool offers it as a first-class mode.
- **Camera/gesture answering** (e.g. raise one or two fingers or tilt the head to pick A/B, as Hands-free already does with gestures) is unique. It suits phone-propped "study while cooking" use and accessibility.

### Gaps
- No sources found on dedicated AI oral-exam simulators, rubric-based essay feedback inside these study apps, or interactive simulations (PhET-style) being generated from notes.

## 6. Pricing, paywall placement and paywall sentiment

### Takeaway
Paywalls sit on (1) the *study mode* itself (Quizlet Learn/Test caps), (2) AI generation volume (Magic Notes, Knowt Ultra, Gizmo daily AI quizzes and lives), (3) premium media (NotebookLM Cinematic Video), and (4) live-game seats (Kahoot/Blooket/Gimkit player caps and modes). The paywall that moved Quizlet Learn behind Plus in 2022 created lasting backlash and a market for "free Quizlet" clones.

### Cited Findings
- **[older: 2022]** Quizlet moved Learn and Test behind Plus. Students hit a wall "after five rounds of Learn and one practice test". There was a Change.org petition and "boycott Quizlet" sentiment. — [Blue Mountain Gator](https://bmgator.org/33901/news/changes-to-quizlet-cause-frustration-among-students/); [Change.org](https://www.change.org/p/end-quizlet-requiring-payment-for-previously-free-features); [Bloomington South Optimist](https://bloomingtonsouthoptimist.org/17407/opinion/quizlets-paywall-hurts-the-students-it-claims-to-help)
- A Trustpilot reviewer said "there are other better FREE apps". — [Trustpilot Quizlet](https://ca.trustpilot.com/review/www.quizlet.com?page=10)
- Price points: Quizlet Plus about $36–45/year, Knowt Ultra $96–150/year, Turbo about $120/year or $20/month, StudyFetch about $96/year, Gizmo about $2.99–13.99/week, Khanmigo $44/year, Gauth about $100/year, Speechify about $139/year, ElevenReader $11/month, Gimkit Pro $59.88/year, Kahoot $36–228/year. — see sections 2–4 for sources ([frontdeskreview](https://frontdeskreview.com/software/ai-study-tools/quizlet/), [forasoft](https://www.forasoft.com/blog/article/ai-tools-creating-study-guides), [firmcritics](https://www.firmcritics.com/review/gimkit/), [taskade](https://www.taskade.com/blog/ai-homework-helpers))
- NotebookLM core study tools are free. Higher source caps and Cinematic Video are on Google AI Pro/Ultra, and students get AI Pro/Plus offers through Dec 31, 2026. — [Google Help](https://support.google.com/notebooklm/answer/16213268?hl=en); [notebooklm-guide](https://notebooklm-guide.com/notebooklm-updates/)

### Inferences
- Student price sensitivity is high, and "free study mode" is a proven acquisition message. With Claude calls going through the server or bring-your-own-key, Singularity can keep *drilling* (SRS, challenge play) free forever and treat *generation* as the only cost centre. Once a pack exists, playing it costs nothing.

### Gaps
- No vendor-verified prices for StudyFetch, Gizmo or Turbo (App Store and third-party only).

## 7. User complaints (hallucinations, shallow questions, distractors, upload limits, accounts)

### Takeaway
The best-documented complaints are about paywalls, ads, lock-in (no export) and missing SRS. Hallucination and shallow-question complaints are widely assumed but poorly documented in sources reachable this session. Reddit threads were not returned by search.

### Cited Findings
- Knowt reviews: ads and paywalls, plus "works some of the time". — [Trustpilot Knowt](https://nz.trustpilot.com/review/knowt.io)
- NotebookLM: no Anki export, no per-card source shown, no SRS. — [notelyn](https://www.notelyn.com/blog/notebooklm-flashcards-suck); [GitHub issue](https://github.com/tom1030507/OpenNotebookLM/issues/180)
- Distractor quality materially affects flashcard value, per Quizlet's own patent on distractor generation. — [Google Patents US12424119B1](https://patents.google.com/patent/US12424119)
- An AI flashcard agent produced "content [that] seems unrelated to the article", an example of the off-source failure mode. — [MindStudio community](https://community.mindstudio.ai/t/flashcard-generator-ready-to-use-agent-bug/1832)
- Kahoot free AI reportedly reads only 3 pages of a file (disputed), an example of upload limits. — [aiteacherhacks](https://aiteacherhacks.com/how-to-use-kahoot-ai-features-teachers/)
- Age and account gates: NotebookLM's flashiest features are 18+, Claude is 18+, and NotebookLM public sharing is off for Education accounts. — [Workspace Updates](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html); [Google Help](https://support.google.com/notebooklm/answer/16322204?hl=en); [notesmakr](https://notesmakr.com/blog/chatgpt-study-mode)
- AnkiHub stewardship raised trust and data-control concerns in the Anki community. — [Anki forum](https://forums.ankiweb.net/t/ankis-growing-up/68610)

### Inferences
- "Every question cites its page, tap to see the highlighted source" directly answers the trust problem, and is cheap to show with pdf.js, which Singularity already lazy-loads.
- A "report bad question" button that removes a question from the shared pack and feeds regeneration would also be distinctive.

### Gaps
- **No Reddit threads (r/GetStudying, r/Anki, r/Teachers, r/college) were surfaced by search.** Direct quotes on hallucinated or shallow questions and bad distractors remain unsourced. A follow-up pass using site:reddit.com fetches is recommended.
- App Store review sentiment for Turbo, StudyFetch and Gizmo was not gathered.

## 8. Growth loops

### Takeaway
Four proven loops: (1) teacher-led live games, where one teacher brings 30 anonymous students per session (Kahoot, Wayground, Blooket); (2) creator-led TikTok paid UGC (Turbo AI); (3) SEO on public user-generated sets (Quizlet, Gizmo's 1M+ public decks, NotebookLM featured/public notebooks); (4) import-from-incumbent switching (Knowt and Gizmo importing Quizlet/Anki).

### Cited Findings
- Kahoot's join flow (PIN, link or QR, no account) puts every player in front of the product. — [Kahoot support](https://support.kahoot.com/hc/articles/360039890713)
- Turbo AI grew via TikTok creators paid about $5/video plus bonuses, reaching about 20k signups/day by Oct 2025. — [TechCrunch](https://techcrunch.com/2025/10/23/20-year-old-dropouts-built-ai-notetaker-turbo-ai-to-5-million-users); [letsdatascience](https://letsdatascience.com/news/founders-scale-ai-study-app-to-13m-revenue-41e281e9)
- Quizlet ranks #5 among US education sites, the result of its SEO library. — [Similarweb](https://www.similarweb.com/top-websites/united-states/science-and-education/education/)
- Gizmo has a public deck library of 1M+ decks and Quizlet/Anki import. — [fruitpunch](https://fruitpunch.ai/review/gizmo)
- Knowt's one-click Quizlet import ships as a Chrome extension. — [Chrome Web Store](https://chromewebstore.google.com/detail/knowt-quizlet-import-ai-n/akegecpdcdbkjioddaingaedacjgfjhm?hl=en)
- NotebookLM public and featured notebooks, plus OpenStax notebooks, act as discovery and SEO. — [Google blog](https://blog.google/technology/google-labs/notebooklm-public-notebooks/); [Google student blog](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-student-features/)
- Platform distribution: Notebook inside Gemini, Search AI Mode and Classroom. — [notebooklm-guide](https://notebooklm-guide.com/notebooklm-updates/)

### Inferences
- Singularity's challenge link plus leaderboard is a *student-led* version of the Kahoot loop: one student makes a pack and the group chat plays it with no accounts. Pair it with a shareable result card (OG image, which Singularity already generates in Next) for TikTok/Instagram-style spread, the Turbo-style loop without paying creators.
- SEO: public packs on the Next landing at `/p/<slug>`, with indexable Q&A text, could mirror Quizlet's long-tail moat. Packs from copyrighted textbooks raise legal and moderation risk.

### Gaps
- No quantified data on Knowt's or Gizmo's acquisition channels, and no 2026 TikTok metrics for Turbo.

## 9. White space / unmet needs a newcomer can exploit

### Takeaway
No surveyed product combines **zero-account creation and play**, **per-question source-page citations**, **free spaced repetition**, and **student-initiated multiplayer challenges**. Nobody uses the **camera and voice as study input/output** (photograph a worksheet → quiz; answer orally; hands-free gestures). On-device and privacy-first is also unclaimed, apart from Kahoot's "not used for training" statement.

### Cited Findings
- Every flashcard/AI study app surveyed requires an account (Quizlet, Knowt, Turbo, StudyFetch, Gizmo, NotebookLM). Only live-game *players* skip accounts. — [Kahoot support](https://support.kahoot.com/hc/en-us/articles/4409807867539); [Google Help public notebooks](https://support.google.com/notebooklm/answer/16322204?hl=en)
- NotebookLM viewers need a Google account, Education accounts cannot share publicly, and many features are 18+. — [Google Help](https://support.google.com/notebooklm/answer/16322204?hl=en); [Workspace Updates](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html)
- NotebookLM flashcards lack per-card sources and SRS. — [notelyn](https://www.notelyn.com/blog/notebooklm-flashcards-suck)
- Cinematic Video is English-only, while Short Video Overviews reach 80+ languages. — [Workspace Updates](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html); [Glasp](https://glasp.co/articles/notebooklm-2026)
- Paywalled study modes remain a sore point. — [Change.org](https://www.change.org/p/end-quizlet-requiring-payment-for-previously-free-features)

### Inferences
- **Opportunities, ranked by fit with Singularity's strengths:**
  1. **No-account challenge link from your own material:** a student makes a pack and classmates play with a leaderboard. Kahoot needs a teacher host, and NotebookLM needs Google sign-in.
  2. **Verify-against-source:** each question shows "p. 14" and tapping it opens the PDF page with the span highlighted. A "dispute this question" flow re-checks the question with Claude against the cited span.
  3. **Camera in, voice out:** photograph a worksheet or whiteboard to get a pack. An oral-exam mode reads questions with TTS, takes answers by STT, and grades them against the source.
  4. **Hands-free drilling:** gestures or head nods for flip, know and don't-know, plus a webcam-attention "focus" streak (reusing Desk Guardian and Hands-free libs). This also serves accessibility.
  5. **Free SRS forever, per browser** (FSRS), with Anki .apkg and Quizlet import/export so it holds nothing hostage. This is the trust signal against NotebookLM lock-in and Anki/AnkiHub worries.
  6. **Privacy:** the PDF is parsed in the browser, only text is sent for generation, no video is uploaded, and the policy says "not stored for training".
  7. **Under-18 and non-English users:** no sign-in removes the age-gated account problem, and Claude handles multilingual generation (pending legal review for minors).
  8. **Spectacle:** the WebGL "pack reveal" or a particle-burst leaderboard is the shareable moment none of the utilitarian tools have.

### Gaps
- No user-research data confirms how much students value citations versus speed.
- Legal and COPPA implications of no-account use by under-13s were not researched.
- Non-English quality of competitors' generators was not measured.

## 10. Summary feature matrix

### Takeaway
Matrix as of Dec 2026. Y = yes, P = partial or paid-only, N = no, ? = unverified. Pricing figures are approximate (mostly third-party).

### Cited Findings
| Product | Upload PDF/slides → cards/quiz | Photo/camera input | Per-question source citation | Spaced repetition | Audio/podcast | Video explainer | Tutor chat | Live multiplayer | No-account play | Share link | Import Quizlet/Anki | Free tier generosity | Paid price (approx) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NotebookLM / Gemini Notebook | Y | P (image sources) | P (in "explain"/chat only) | N (progress + rerun missed) | Y | Y (Cinematic paid, 18+) | Y (Learning Guide) | N | N (Google acct) | P (Google acct; off for Edu) | N | High | AI Pro/Ultra |
| Quizlet | P (Magic Notes, paid) | ? | N | P (Learn, capped) | P (Coconote) | N | ? (Q-Chat status disputed) | Y (Live, teacher) | N | Y (public sets) | N/A | Low (Learn capped) | ~$36–45/yr |
| Knowt | Y | ? | N | Y (free) | ? | P (lecture video→notes) | P (voice tutor, paid?) | Y (live collab) | N | Y | Y (Quizlet) | High (ads) | $96–150/yr |
| Turbo AI | Y | ? | N | ? | ? | N | Y | N | N | ? | ? | Low | ~$120/yr |
| StudyFetch | Y | ? | N | ? | ? | ? | Y | N | N | ? | ? | Low | ~$96/yr |
| Gizmo | Y | Y (photos) | N | Y | N | N | Y | Y (Gizmo Live) | N | Y (public decks) | Y | Medium (lives) | $2.99–13.99/wk |
| Anki (+AnkiHub) | P (AnkiHub AI, ?) | N | N | Y (FSRS) | N | N | N | N | N/A (local app) | Y (shared decks) | Y | Very high (desktop free) | iOS app; AnkiHub sub |
| Wayground | Y (AI from uploads) | ? | N | N | N | N | N | Y | ? | Y | ? | Medium (100 players, 20 activities) | Schools by quote |
| Kahoot | Y (AI from PDF/link) | N | N | N | N | N | N | Y | Y (players) | Y | ? | Low–Med (~40 players) | $36–228/yr |
| Blooket | ? | N | N | N | N | N | N | Y | ? | Y | ? | Medium (60 players) | Plus tiers |
| Gimkit | Y (AI) | N | N | N | N | N | N | Y | ? | Y | ? | Low (3 rotating modes) | $59.88/yr |
| ChatGPT Study Mode | P (chat uploads) | Y | N | N | P (voice) | N | Y | N | N | N | N | High | Plus/Pro |
| Claude learning mode | P (chat uploads) | Y | P (can quote) | N | N | N | Y | N | N | N | N | ? (availability disputed; 18+) | Pro/Edu |
| Gemini Guided Learning | P | Y | N | N | P | P (embeds video) | Y | N | N | N | N | High | AI Pro |
| Khanmigo | N (Khan content) | ? | N | N | N | N | Y | N | N | N | N | Free for teachers | $44/yr |
| Photomath/Gauth/Brainly | N | Y (core) | N | N | N | N | P | N | N | N | N | Medium | ~$40–100/yr |
| Speechify / ElevenReader | N (listen only) | P (scan) | N | N | Y | N | N | N | N | N | N | ElevenReader 10 h/mo | $139/yr; $11/mo |
| **Singularity Study Packs (proposed)** | Y | Y (camera) | **Y (page-level)** | **Y (free, per browser)** | Possible (TTS) | Possible | Y (Claude) | **Y (challenge link)** | **Y** | **Y** | Planned | **High** | Free / BYO key |

Sources for each cell are in sections 1–8 above (notably [Workspace Updates](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html), [Google Help](https://support.google.com/notebooklm/answer/16322204?hl=en), [Kahoot support](https://support.kahoot.com/hc/articles/360039890713), [fruitpunch Gizmo](https://fruitpunch.ai/review/gizmo), [Knowt Chrome listing](https://chromewebstore.google.com/detail/knowt-quizlet-import-ai-n/akegecpdcdbkjioddaingaedacjgfjhm?hl=en), [forasoft pricing](https://www.forasoft.com/blog/article/ai-tools-creating-study-guides)).

### Inferences
- The proposed product's four bold cells (page-level citations, free SRS, no-account multiplayer, camera input) have no surveyed competitor holding all of them. Gizmo and NotebookLM each hold two to three, behind accounts.

### Gaps
- Cells marked "?" are unverified. Many "Y/N" calls for Turbo, StudyFetch, Blooket and Wayground rest on third-party reviews rather than product testing.
- Revisely, RemNote, Brainscape and Kahoot! Learning Apps are omitted from the matrix for lack of sources.
