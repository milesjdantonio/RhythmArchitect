# Project Reflection

## 1. What changed from the spec, and why?

The biggest change from the original specification was how songs are generated. Originally, we planned to use the Claude API to generate notes for each difficulty. However, we realized that this approach wouldn't produce sufficiently accurate rhythm charts, so we replaced it with a browser-based audio analysis system using machine learning models and signal processing.

We also expanded the original three difficulties (Easy, Medium, Hard) to include Ultra, redesigned the note system to support pitch and hold notes, and added features like Practice Mode, Overdrive, and 3D visual effects.

The backend also grew beyond its original purpose to include persistent song storage, YouTube integration, and server-side score validation. Overall, these changes were made to improve chart accuracy, gameplay depth, and turn the original assignment into a more complete standalone rhythm game.

## 2. What does “separation of concerns” mean to you after this project?

After this project, I understand separation of concerns as keeping different parts of a program responsible for specific tasks instead of having everything depend on everything else. Each component should have a clear purpose and communicate with other components through defined interfaces.

For example, the frontend handles displaying the game and responding to player input, while the backend handles things like storing songs and validating scores. Separating these responsibilities makes the project easier to understand, test, and modify without accidentally breaking unrelated features.

## 3. Where did keeping the model and view apart pay off?

Keeping the model and view separate paid off when we expanded the gameplay and changed how songs were generated. We could improve the frontend's presentation and add features without having to completely redesign the underlying song and note data.

For example, adding visual effects and changing how notes appeared did not require us to redesign the entire song structure. Similarly, the frontend could display song information without being responsible for how that information was stored or generated.

This separation made it easier to work on different parts of the project independently.

## 4. What did adding your D4 feature reveal about your design — and what would you draw differently if you started over?

Adding Practice Mode revealed that our original design needed to be flexible enough to support different ways of playing the game. We had to introduce additional gameplay behavior without disrupting the existing game modes.

It showed me that features are easier to add when the underlying systems are designed around reusable components rather than being tightly connected to one specific game mode.

If I started over, I would draw clearer boundaries between the game modes, gameplay logic, and shared systems. I would also plan for features like Practice Mode earlier so that adding them would require fewer changes to existing code.

## 5. Where did MVC feel like overhead, and how did you handle it?

MVC sometimes felt like overhead when a feature was relatively small and required passing information through several classes or layers just to accomplish something simple. At times, the separation made the implementation feel more complicated than the actual functionality required.

I handled this by keeping responsibilities clear while avoiding unnecessary complexity. I tried to make sure each class had a meaningful purpose rather than creating extra layers just to follow the pattern. I learned that MVC is useful as a structure, but it should support the design instead of becoming the entire goal.

## 6. How did your approach to using GenAI shift across all three projects?

My approach to GenAI changed significantly throughout the three projects. Initially, I used it primarily for brainstorming and understanding what I wanted to build. My prompts were broad, and I asked it to help develop ideas, explain limitations, and create an initial project specification. I kept the suggestions that fit my goals and removed ideas that were unnecessary or outside the project's scope.

During implementation, I shifted toward using GenAI as a development assistant. I used it to create and iterate on Spring Boot functionality, improve the Song Mapper, connect the frontend to the backend, and implement features like Practice Mode. Rather than accepting the first solution, I tested different approaches, questioned the results, and compared newer implementations against older ones. I also used it to review the rubric and identify missing requirements.

By the final project, my prompts became much more specific and focused on debugging, testing, and polishing the existing product. I used GenAI to help deploy the website to a custom domain, clean up the codebase, fix Safari and mobile issues, and improve frontend performance. I found that providing actual error messages, relevant context, and examples of what was wrong produced much better results than simply asking it to fix something.

Overall, I moved from using GenAI to figure out what I wanted to build, to using it to help implement that design, and finally to using it to improve and maintain a working product. I also learned that GenAI is most useful when I actively test, question, and evaluate its suggestions rather than blindly accepting them.