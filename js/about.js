// What a person should be able to look up inside the app: how it works, where the numbers come from, privacy, licences.
import { html } from './vendor.js';
import { Page } from './ui.js';
import { APP } from './config.js';
import { S } from './store.js';

const Text = ({ title, close, children }) => html`<${Page} title=${title} close=${close} head=${title}><div class="prose">${children}</div><//>`;
const link = (url, text) => html`<a href=${url} target="_blank" rel="noopener">${text}</a>`;

export const How = ({ close }) => html`<${Text} title="How it works" close=${close}>
  <h2>The wolf</h2><p>Each morning it is grey. Every habit you keep and every goal you reach fills one band of it, in that habit’s colour. When everything on the day’s list is done, the wolf is full.</p>
  <h2>Ticking</h2><p>Tap a habit to tick it, tap again to undo. For counted habits the plus adds one step, and a tap on the name opens the exact number. Habits in minutes start a timer that keeps running when you leave the app.</p>
  <h2>Streaks</h2><p>A streak counts the days in a row on which the habit was due. Days it was not due change nothing. Today only counts once it is ticked, so the number never drops before the day is over. Weekly habits count weeks instead.</p>
  <h2>Days off</h2><p>At the bottom of the day you can take it off, for illness, travel or rest. It is left out of every score and your streaks stay as they are.</p>
  <h2>When a day starts</h2><p>${S.settings.dayStart ? `A new day begins at 0${S.settings.dayStart}:00, so what you tick after midnight still counts for the evening before.` : 'A new day begins at midnight.'} You can change the hour in Settings.</p>
  <h2>Changing a habit</h2><p>A new schedule or a higher goal counts from today. Past days keep the rules they had. Archiving keeps the history, deleting removes it.</p>
  <h2>Correcting the past</h2><p>Tap a day in the week at the top of Today, or in a habit’s calendar, and change it.</p><//>`;

export const Sources = ({ close }) => html`<${Text} title="Sources and method" close=${close}>
  <p><b>This app is a diary. It gives no medical advice and does not diagnose or treat anything.</b> Talk to a doctor before you change your diet, weight or training, above all if you are pregnant, have a condition or have had an eating disorder.</p>
  <h2>Body fat</h2><p>Estimated from the tape measures and height with the U.S. Navy circumference formulas (Hodgdon and Beckett, Naval Health Research Center, reports 84-11 and 84-29, 1984). For men: 495 / (1.0324 − 0.19077 · log₁₀(waist − neck) + 0.15456 · log₁₀(height)) − 450. For women: 495 / (1.29579 − 0.35004 · log₁₀(waist + hips − neck) + 0.22100 · log₁₀(height)) − 450. Lengths in cm. The usual error is 3 to 4 percentage points, and more for very lean or very muscular people.</p>
  <h2>Weight</h2><p>The curve is the mean of the weigh-ins of the last 7 days, because a single day moves with water and food. The pace is a straight line through the last three weeks.</p>
  <h2>Limits in the app</h2><p>Goal weights under a body mass index of 18.5 are not accepted. That is where the World Health Organization’s underweight range begins. A plan can lose at most 1 kg (2.2 lb) a week, in line with the pace of 1 to 2 pounds a week the U.S. Centers for Disease Control and Prevention describes. Calorie targets under 1,200 kcal are not accepted, the lowest intake the CDC’s diabetes prevention programme allows for anyone. The app warns when weight comes off faster than planned.</p>
  <h2>Food</h2><p>The first foods in the list use rounded values from USDA FoodData Central. Everything else is what you type.</p>
  <h2>Apple Health</h2><p>With your permission the app reads steps, active energy, sleep and weight. It writes nothing back. A number you type always replaces the one from Health for that day.</p>
  <h2>Read more</h2><p>${link('https://apps.dtic.mil/sti/pdfs/ADA143890.pdf', 'Hodgdon and Beckett 1984, men')}<br />${link('https://apps.dtic.mil/sti/pdfs/ADA146456.pdf', 'Hodgdon and Beckett 1984, women')}<br />${link('https://www.who.int/europe/news-room/fact-sheets/item/nutrition---maintaining-a-healthy-lifestyle', 'WHO on body mass index')}<br />${link('https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html', 'CDC on losing weight')}<br />${link('https://fdc.nal.usda.gov', 'USDA FoodData Central')}</p><//>`;

export const Privacy = ({ close }) => html`<${Text} title="Privacy" close=${close}>
  <p><b>Your diary stays on this iPhone. We do not collect anything.</b></p>
  <h2>What is stored</h2><p>Your habits, ticks, notes, measures, meals, photos and settings are kept in the app’s own storage on this device. There is no account, no server, no advertising, no tracking and no analytics.</p>
  <h2>Apple Health</h2><p>If you connect it, the app reads steps, active energy, sleep and weight to fill in your days. This is used only to show it to you. It is never shared, never used for advertising and never sent anywhere. You can stop at any time in the Health app or in Settings.</p>
  <h2>Camera and photos</h2><p>Only used when you add a picture to a meal. The app keeps its own smaller copy without the place where it was taken.</p>
  <h2>Reminders and Face ID</h2><p>Reminders are made on the device. Face ID is checked by iOS; the app only learns whether it worked.</p>
  <h2>Backups</h2><p>The app keeps a copy of your diary for the last 7 days in its folder in Files. When you make a backup, export or share something, it goes only where you send it. The normal backup of your iPhone includes the app’s data under Apple’s terms.</p>
  <h2>Deleting</h2><p>Settings, Erase everything deletes it all. Deleting the app does the same.</p>
  <h2>Children</h2><p>The app is not made for children under 13 and collects no data from anyone.</p>
  <h2>Contact</h2><p>${APP.support ? html`Questions: ${link('mailto:' + APP.support, APP.support)}.` : 'Questions: see the support page of the app in the App Store.'}${APP.site && html`<br />The same text online: ${link(APP.site + 'privacy.html', APP.site.replace(/^https?:\/\//, '') + 'privacy.html')}`}</p><//>`;

const MIT = 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
export const Licences = ({ close }) => html`<${Text} title="Licences" close=${close}>
  <p>${APP.name} uses these open-source parts. Thank you.</p>
  <p><b>Preact 10</b><br />Copyright 2015-present Jason Miller. MIT licence.</p><p><b>htm 3</b><br />Copyright 2018 Google Inc. Apache License 2.0, ${link('https://www.apache.org/licenses/LICENSE-2.0', 'apache.org/licenses/LICENSE-2.0')}</p><p><b>Phosphor Icons 2</b><br />Copyright 2023 Phosphor Icons. MIT licence.</p>
  <p><b>Rubik</b><br />Copyright 2015 The Rubik Project Authors. SIL Open Font License 1.1, ${link('https://openfontlicense.org', 'openfontlicense.org')}. The font is used unchanged; it may not be sold by itself.</p>
  <h2>MIT licence</h2><p style="font-size:13px;line-height:18px" class="dim">${MIT}</p><//>`;
