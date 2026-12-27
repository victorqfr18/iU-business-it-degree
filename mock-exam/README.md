# Java mock exam

Practice papers for Data Structures and Java Class Library (DLBCSDSJCL01), in the real format: 15 multiple-choice and 5 written questions, 50% to pass. Every paper is different.

It exists because of attempt 2: multiple choice went well, but the written code didn't, and only recognition had been practised. Here the written questions start from an empty page.

## How it works

- **Full exam**: 15 + 5 questions, 80 points, against the clock. The points follow the Java EE exam (3 per multiple-choice question). The real paper for this module may split them differently.
- **Written only**: 5 written questions, starting with your weakest. Until there are marks, it starts with what went wrong in attempt 2.
- Type the code, or write it by hand and mark it yourself.
- Handing in marks everything. Written answers are checked for their key lines, typical mistakes get a red note, and the model answer is next to yours. Each point is a tick box, so you can correct the marking.
- **Copy report for Claude** makes a `WEAK-SPOT REPORT` that the Claude project already understands (see [`../flashcards/CLAUDE_PROJECT.md`](../flashcards/CLAUDE_PROJECT.md)).

Papers and marks are saved in the browser only.

## The answers are checked with real Java

```
node mock-exam/tests/run.mjs
```

This needs Node and a JDK. It makes 25 versions of each of the 71 question templates and compiles and runs their Java, over 1,100 snippets, to confirm that the marked answer is what Java really prints. It also checks that model answers get full marks and that typical wrong answers lose points.

The questions are based on the topics in this repo's module README, not on real exam questions.

## Files

- `bank.js`: the questions and the marking
- `app.js` and `index.html`: the page
- `tests/run.mjs`: the checks above

To run it on your computer: `python3 -m http.server` in this folder, then open http://localhost:8000.
