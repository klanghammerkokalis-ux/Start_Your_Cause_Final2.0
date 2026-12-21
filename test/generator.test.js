const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function load(file, names) {
  const source = fs.readFileSync(file, 'utf8') + `\nthis.__exports = {${names.join(',')}};`;
  const context = { console, Date };
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.__exports;
}

const answers = {
  orgName: 'Bright River Youth Center', problem: 'Students lack safe after-school support.',
  website: 'https://brightriver.example',
  activities: 'Provide tutoring and meals.', missionStatement: 'Support students through tutoring and meals.',
  whoHelp: 'Students ages 8–14', howMany: '120', location: 'Kane County, Illinois',
  orgType: 'Public Charity', state: 'IL', address: '100 Test Street, St. Charles, IL 60174',
  agentName: 'Taylor Agent', agentAddress: '200 Agent Street, St. Charles, IL 60174',
  founderName: 'Jordan Founder', founderEmail: 'jordan@example.test', founderAddress: '100 Test Street, St. Charles, IL 60174', board2: 'Avery Director',
  board3: 'Morgan Treasurer', board4: '', board5: '', fundingSources: ['Individual donations'],
  president: 'Jordan Founder', secretary: 'Avery Director', treasurer: 'Morgan Treasurer',
  budget: '$15,000', expenses: 'Tutoring supplies and meals', employees: 'No — all volunteers',
  lawyer: 'No — doing it myself', filingFee: 'Yes', specialCircumstances: ['None of the above'],
  notes: '', fiscal: 'January 1 – December 31 (Calendar Year)',
  meetFreq: 'Quarterly (4 times per year)', spendLimit: '$500', comp: 'No — all volunteer board'
};
const state = { name: 'Illinois', form: 'Articles of Incorporation', fee: 50, agency: 'Illinois Secretary of State', agencyUrl: 'https://www.ilsos.gov/', processingDays: '10', solicitationReg: true, solicitationFee: 15, unique: [], notes: '' };

test('all nine formation packet documents render customer data', () => {
  const { generateAllDocs } = load('docgen.js', ['generateAllDocs']);
  const docs = generateAllDocs(answers, state);
  assert.equal(Object.keys(docs).length, 9);
  for (const [name, html] of Object.entries(docs)) {
    assert.ok(html.length > 500, `${name} should render substantive content`);
    assert.match(html, /Bright River|Jordan Founder|Illinois/);
    assert.doesNotMatch(html, /undefined|null/);
  }
});

test('articles render registered-agent and incorporator details', () => {
  const { generateAllDocs } = load('docgen.js', ['generateAllDocs']);
  const articles = generateAllDocs(answers, state).articles;
  assert.match(articles, /Taylor Agent/);
  assert.match(articles, /200 Agent Street/);
  assert.match(articles, /100 Test Street/);
});

test('annual documents use the customer website and never claim StartYourCause.org is theirs', () => {
  const { generateYearlyDocs } = load('yearly-docs.js', ['generateYearlyDocs']);
  const docs = generateYearlyDocs(answers, state, 2025);
  assert.equal(Object.keys(docs).length, 4);
  assert.doesNotMatch(docs.form990, /<td>Website<\/td><td>\s*StartYourCause\.org/i);
  assert.match(docs.form990, /<td>Website<\/td><td>https:\/\/brightriver\.example<\/td>/);
  const blankDocs = generateYearlyDocs({...answers, website: ''}, state, 2025);
  assert.match(blankDocs.form990, /<td>Website<\/td><td><span class="blank"/);
});

test('all annual documents render safely and donor letters do not assume IRS recognition', () => {
  const { generateYearlyDocs } = load('yearly-docs.js', ['generateYearlyDocs']);
  const docs = generateYearlyDocs(answers, state, 2025);
  assert.deepEqual(Object.keys(docs), ['form990', 'stateReport', 'annualMinutes', 'donorLetters']);
  for (const [name, html] of Object.entries(docs)) {
    assert.ok(html.length > 500, `${name} should render substantive content`);
    assert.match(html, /Bright River|Jordan Founder|Illinois/);
    assert.doesNotMatch(html, /undefined|null/);
  }
  assert.match(docs.donorLetters, /Confirm tax-exempt status before use/);
  assert.match(docs.donorLetters, /Include only after verification/);
  assert.doesNotMatch(docs.donorLetters, /Bright River Youth Center<\/strong> is a 501\(c\)\(3\)/);
  assert.doesNotMatch(docs.donorLetters, /IRS-Compliant Gift Acknowledgment Letters/);
});

test('generated documents escape customer-supplied HTML', () => {
  const { generateAllDocs } = load('docgen.js', ['generateAllDocs']);
  const docs = generateAllDocs({...answers, orgName: '<script>alert(1)</script>'}, state);
  assert.doesNotMatch(Object.values(docs).join(''), /<script>alert\(1\)<\/script>/);
});

test('visitors can begin the questionnaire without an account', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  const goFunction = home.match(/function go\(id\) \{[\s\S]*?\n\}/)?.[0] || '';
  assert.doesNotMatch(goFunction, /id === 'form'.*hasAccountSession/);
  assert.match(home, /No account or payment required to begin/);
  assert.match(home, /No account is required to begin/);
});

test('organic acquisition pages are indexable and linked', () => {
  const expected = [
    'nonprofit-startup-cost-calculator', 'nonprofit-filing-fees-by-state', 'resource-partners',
    'start-a-nonprofit-california', 'start-a-nonprofit-texas',
    'start-a-nonprofit-florida', 'start-a-nonprofit-new-york',
    'start-a-nonprofit-pennsylvania', 'start-a-nonprofit-georgia',
    'start-a-nonprofit-north-carolina', 'start-a-nonprofit-michigan',
    'start-a-nonprofit-ohio', 'start-a-nonprofit-new-jersey',
    'nonprofit-board-meeting-agenda-template',
    'nonprofit-organizational-meeting-minutes-template',
    'form-1023-27-month-deadline',
    'illinois-charitable-registration-before-fundraising'
  ];
  const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
  const redirects = fs.readFileSync('netlify.toml', 'utf8');
  const resources = fs.readFileSync('resources.html', 'utf8');
  for (const slug of expected) {
    const page = fs.readFileSync(`${slug}.html`, 'utf8');
    assert.match(page, new RegExp(`<link rel="canonical" href="https://startyourcause\\.org/${slug}"`));
    assert.match(page, /<meta name="description"/);
    assert.match(sitemap, new RegExp(`https://startyourcause\\.org/${slug}`));
    assert.match(redirects, new RegExp(`from = "/${slug}"`));
    assert.match(resources, new RegExp(`href="/${slug}"`));
  }
});

test('Form 1023 deadline calculator counts 27 months after the formation month', () => {
  const page = fs.readFileSync('form-1023-27-month-deadline.html', 'utf8');
  const deadline = (year, month) => new Date(Date.UTC(year, month - 1 + 28, 0)).toISOString().slice(0, 10);
  assert.equal(deadline(2026, 1), '2028-04-30');
  assert.equal(deadline(2024, 2), '2026-05-31');
  assert.match(page, /Date\.UTC\(parts\[0\],parts\[1\]-1\+28,0\)/);
  assert.match(page, /form_1023_deadline_result/);
});

test('resource email signup has consent, spam protection, and a noindex confirmation page', () => {
  const resources = fs.readFileSync('resources.html', 'utf8');
  const confirmation = fs.readFileSync('email-signup-confirmed.html', 'utf8');
  assert.match(resources, /data-netlify="true"/);
  assert.match(resources, /netlify-honeypot="company"/);
  assert.match(resources, /name="consent" value="yes" required/);
  assert.match(resources, /%\{submissionId\}/);
  assert.match(confirmation, /name="robots" content="noindex"/);
});

test('homepage founder checklist signup requires consent and blocks bots', () => {
  const homepage = fs.readFileSync('index.html', 'utf8');
  assert.match(homepage, /name="founder-checklist"/);
  assert.match(homepage, /netlify-honeypot="company"/);
  assert.match(homepage, /name="consent" value="yes" required/);
  assert.match(homepage, /%\{submissionId\}/);
  assert.match(homepage, /generate_lead/);
  assert.match(homepage, /lead_source:\s*'founder_checklist'/);
  assert.doesNotMatch(homepage, /form name="founder-checklist"[^>]+onsubmit=/);
});

test('funnel analytics are attached outside Netlify form markup', () => {
  const homepage = fs.readFileSync('index.html', 'utf8');
  const resources = fs.readFileSync('resources.js', 'utf8');
  assert.match(homepage, /addEventListener\('submit'/);
  assert.match(resources, /form\[name="nonprofit-startup-updates"\]/);
  assert.match(resources, /addEventListener\('submit'/);
  assert.match(resources, /generate_lead/);
  assert.match(resources, /lead_source:'resource_updates'/);
  const formMarkup = fs.readFileSync('resources.html', 'utf8');
  assert.doesNotMatch(formMarkup, /form name="nonprofit-startup-updates"[^>]+onsubmit=/);
});

test('test traffic can be excluded without disabling production analytics', () => {
  const homepage = fs.readFileSync('index.html', 'utf8');
  const resources = fs.readFileSync('resources.js', 'utf8');
  assert.match(homepage, /syc_test/);
  assert.match(homepage, /sycAnalyticsDisabled/);
  assert.match(resources, /syc_test/);
  assert.match(resources, /sycAnalyticsDisabled/);
});

test('purchase analytics are deduplicated by checkout session', () => {
  const paywall = fs.readFileSync('paywall.js', 'utf8');
  assert.match(paywall, /syc_purchase_tracked_/);
  assert.match(paywall, /trackSycEvent\('purchase'/);
  assert.match(paywall, /localStorage\.setItem\(purchaseKey, 'true'\)/);
});

test('returning access refreshes expired tokens and preserves purchase evidence on failure', async () => {
  for (const recovered of [true, false]) {
    const stored = new Map([
      ['syc_checkout_session_id', 'cs_test_saved'],
      ['syc_auth_access_token', 'expired'],
    ]);
    const calls = [];
    const context = {
      console, URLSearchParams,
      localStorage: {
        getItem: key => stored.get(key) || null,
        setItem: (key, value) => stored.set(key, value),
        removeItem: key => stored.delete(key),
      },
      window: { location: { search: '', hash: '', pathname: '/' }, addEventListener() {} },
      document: { addEventListener() {}, getElementById() { return null; } },
    };
    vm.createContext(context);
    vm.runInContext(fs.readFileSync('paywall.js', 'utf8'), context);
    context.verifyAccess = async () => { calls.push('verify'); return calls.length > 1 && recovered; };
    context.refreshCustomerToken = async () => { calls.push('refresh'); return 'fresh'; };
    context.verifyCustomerToken = async () => false;
    assert.equal(await context.restoreVerifiedAccess(), recovered);
    assert.deepEqual(calls.slice(0, 3), ['verify', 'refresh', 'verify']);
    assert.equal(stored.get('syc_checkout_session_id'), 'cs_test_saved');
    assert.equal(context.hasAccess(), false, 'unverified stored evidence must not unlock documents');
  }
});

test('one-time formation customers are not sent to subscription cancellation', () => {
  const paywall = fs.readFileSync('paywall.js', 'utf8');
  assert.match(paywall, /verifiedAccess\.subscriptionStatus === 'formation_access'/);
  assert.match(paywall, /one-time payment and does not renew automatically/);
});

test('questionnaire saves and maps the optional nonprofit website', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  assert.match(home, /id="f_website"/);
  assert.match(home, /'f_orgName','f_website'/);
  assert.match(home, /website: fv\('f_website'\)/);
});

test('high-performing organic pages provide direct conversion paths', () => {
  const resources = fs.readFileSync('resources.js', 'utf8');
  assert.match(resources, /start-a-nonprofit-illinois/);
  assert.match(resources, /illinois_next_intake/);
  assert.match(resources, /nonprofit-startup-cost-calculator/);
  assert.match(resources, /1023-vs-1023-ez/);
  assert.match(resources, /data-track="quiz_start"/);
});

test('quick-start intake delivers value before the detailed questionnaire', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  assert.match(home, /Step 1 of 8 — 5-minute quick start/);
  assert.match(home, /id="f_orgName"/);
  assert.match(home, /id="f_stateSelect"/);
  assert.match(home, /id="f_mission"/);
  assert.match(home, /id="f_founderEmail"/);
  assert.match(home, /id="quick-start-preview"/);
  assert.match(home, /questionnaire_quick_start_complete/);
  assert.match(home, /questionnaire_value_preview/);
});

test('50-state filing directory is indexable, complete, and conversion-ready', () => {
  const directory = fs.readFileSync('nonprofit-filing-fees-by-state.html', 'utf8');
  const resources = fs.readFileSync('resources.html', 'utf8');
  const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
  assert.match(directory, /Nonprofit filing fees and official links by state/);
  assert.equal((directory.match(/<tr data-state=/g) || []).length, 50);
  assert.match(directory, /FOUNDERS49/);
  assert.match(directory, /no automatic renewal/i);
  assert.match(directory, /does not submit filings or government fees/i);
  assert.match(resources, /href="\/nonprofit-filing-fees-by-state"/);
  assert.match(sitemap, /nonprofit-filing-fees-by-state/);
});

test('dedicated customer funnel events are distinct from generic form analytics', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  const account = fs.readFileSync('account.js', 'utf8');
  const paywall = fs.readFileSync('paywall.js', 'utf8');
  assert.match(home, /questionnaire_complete/);
  assert.match(account, /account_created/);
  assert.match(home, /checkout_started/);
  assert.match(paywall, /checkout_started/);
  assert.match(paywall, /trackSycEvent\('purchase'/);
});

test('abandoned questionnaire recovery requires explicit consent', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  assert.match(home, /name="questionnaire-recovery" data-netlify="true"/);
  assert.match(home, /id="f_recoveryConsent"/);
  assert.match(home, /if\(!consent\?\.checked/);
  assert.match(home, /consent:'yes'/);
  assert.match(home, /replying “unsubscribe/);
});

test('checkout surfaces access, renewal, filing-fee, and brand-only support terms', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  const paywall = fs.readFileSync('paywall.js', 'utf8');
  for (const content of [home, paywall]) {
    assert.match(content, /Stripe securely processes payment|Secure payment via Stripe/);
    assert.match(content, /does not renew/);
    assert.match(content, /Government (filing )?fees|Government fees/);
    assert.match(content, /hello@startyourcause\.org/);
  }
});

test('trust methodology is transparent, indexable, and identity-safe', () => {
  const methodology = fs.readFileSync('how-we-build-our-resources.html', 'utf8');
  const homepage = fs.readFileSync('index.html', 'utf8');
  const resources = fs.readFileSync('resources.html', 'utf8');
  const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
  const redirects = fs.readFileSync('netlify.toml', 'utf8');
  assert.match(methodology, /How we build our nonprofit resources/);
  assert.match(methodology, /Form 1023 instructions/);
  assert.match(methodology, /Last reviewed September 27, 2026/);
  assert.match(methodology, /does not imply.*endorses/i);
  assert.match(methodology, /author.*Organization.*Start Your Cause/);
  assert.doesNotMatch(methodology, /SHRM|PMP|Waybridge|Kristin|Kokalis/i);
  assert.match(homepage, /href="\/how-we-build-our-resources"/);
  assert.match(resources, /href="\/how-we-build-our-resources"/);
  assert.match(sitemap, /how-we-build-our-resources/);
  assert.match(redirects, /from = "\/how-we-build-our-resources"/);
});

test('all 13 documents generate for every supported state and territory', () => {
  const { STATE_DATA } = load('states.js', ['STATE_DATA']);
  const { generateAllDocs } = load('docgen.js', ['generateAllDocs']);
  const { generateYearlyDocs } = load('yearly-docs.js', ['generateYearlyDocs']);
  assert.equal(Object.keys(STATE_DATA).length,56);
  for (const [code, stateData] of Object.entries(STATE_DATA)) {
    const sample = {...answers,state:stateData.name};
    const docs = {...generateAllDocs(sample,stateData),...generateYearlyDocs(sample,stateData,2025)};
    assert.equal(Object.keys(docs).length,13,code);
    for (const [name,html] of Object.entries(docs)) {
      assert.match(html, /<!DOCTYPE html>/i, `${code}/${name}`);
      assert.doesNotMatch(html, /undefined|\[object Object\]/, `${code}/${name}`);
    }
  }
});

test('scholarship guide is sourced, tracked, bounded, and indexable', () => {
  const guide = fs.readFileSync('can-a-nonprofit-give-scholarships-to-individuals.html', 'utf8');
  const resources = fs.readFileSync('resources.html', 'utf8');
  const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
  const redirects = fs.readFileSync('netlify.toml', 'utf8');
  assert.match(guide, /charitable class/i);
  assert.match(guide, /objective and nondiscriminatory/i);
  assert.match(guide, /Schedule H/);
  assert.match(guide, /Form 8940/);
  assert.match(guide, /G-BE983T68NN/);
  assert.match(guide, /data-track="scholarship_primary_cta"/);
  assert.match(guide, /author.*Organization.*Start Your Cause/);
  assert.match(guide, /does not design or approve scholarship procedures.*submit state or IRS filings/i);
  assert.doesNotMatch(guide, /Kristin|Kokalis|SHRM|PMP|Waybridge/i);
  assert.match(resources, /href="\/can-a-nonprofit-give-scholarships-to-individuals"/);
  assert.match(sitemap, /can-a-nonprofit-give-scholarships-to-individuals/);
  assert.match(redirects, /from = "\/can-a-nonprofit-give-scholarships-to-individuals"/);
});
