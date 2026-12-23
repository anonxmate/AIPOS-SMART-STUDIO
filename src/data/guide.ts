import type { FeatureStatus, ScreenId } from '../types/aipos';

/** What a working page is for and how to use it. Plan pages are described by PLAN_PAGES. */
export interface GuideEntry {
  about: string;
  steps: string[];
  status: FeatureStatus;
  /** What it cannot do yet, in plain words. */
  limits?: string;
}

/** The order to follow for a first real episode. Each step names the menu item to open. */
export const FIRST_EPISODE: { screen: ScreenId; text: string }[] = [
  { screen: 'command-centre', text: 'Press New Project at the top of any page. Choose Production, pick the kind of video (for a faceless channel, Faceless), give it a title and a budget cap.' },
  { screen: 'production-script-engine', text: 'Open the Script Production Engine, choose the same kind and your project, describe the idea, choose the length and press Cook Full Script. If you already have a script, paste it under Use your own script instead. Then read it and approve it.' },
  { screen: 'video-generation', text: 'Open Video Generation, pick the approved script, choose wide or tall, and press Prepare shots. For each shot, copy the prompt, make the video in Google Flow, then add it and approve or reject it.' },
  { screen: 'video-generation', text: 'Still in Video Generation, under Finish the episode: copy the narration to record it, add the voice track, download the approved takes and the edit list, edit the episode in your editor, then add the finished cut and approve it. The approved cut is the export.' },
  { screen: 'quality-rights', text: 'Record the rights review for what you used. Nothing is cleared for release until a person has reviewed it.' },
  { screen: 'cost-usage', text: 'Check what the project has spent against its cap.' },
];

const SAMPLE_TEXT = 'Its figures come from built-in sample logic, not from real measurements.';

export const GUIDE: Partial<Record<ScreenId, GuideEntry>> = {
  'command-centre': {
    about: 'The home page. It shows your projects, what is waiting for your approval, alerts about rights, and the route into each kind of production.',
    steps: [
      'Use What do you want to make? to open a production studio.',
      'Press New Project at the top to start a project.',
      'Use Approvals and the bell at the top to see what needs your decision.',
    ],
    status: 'Implemented',
    limits: 'The resource and 3D orchestration panels are marked DEMO: nothing measures them yet.',
  },
  'studio-divisions': {
    about: 'All 31 divisions of the blueprint, each with its status: works, partly works, planned or paused.',
    steps: ['Press Open on a division to go to its page.'],
    status: 'Implemented',
  },
  'team-tasks': {
    about: 'The AI agent roles, grouped by department, with what each is responsible for, its tools and its real status, above the task queue.',
    steps: ['Read which roles are working today.', 'Pause, resume, retry or cancel a task in the queue.'],
    status: 'Partially Implemented',
    limits: 'The agents do not yet run on their own; tasks are records you control.',
  },
  'production-home': {
    about: 'The overview of the production studio: every kind of production and its projects.',
    steps: ['Pick a kind of production, or press Open Workspace on a project.'],
    status: 'Implemented',
  },
  'production-movies': {
    about: 'Films, shorts and series performed by virtual actors who keep the same look in every scene.',
    steps: ['Create a Movie project with New Project.', 'Write its script in the Script Production Engine.', 'Open the project to see its plan, script and characters.'],
    status: 'Partially Implemented',
  },
  'production-documentaries': {
    about: 'Investigative, historical, educational and biographical documentaries. Every claim needs a source.',
    steps: ['Create a Documentary project.', 'In the project, add each claim with its source in the claim register.', 'Write the script in the Script Production Engine.'],
    status: 'Partially Implemented',
  },
  'production-cartoons': {
    about: 'Animated series and stories, with fixed character looks and child-safe advertising rules.',
    steps: ['Create a Cartoon project.', 'Write its script in the Script Production Engine.'],
    status: 'Partially Implemented',
  },
  'production-faceless': {
    about: 'Faceless channels: explainer and story videos without a presenter, in wide and tall formats.',
    steps: [
      'Press Save Channel after filling in a channel profile.',
      'Add topics with their evidence and press Queue Topic.',
      'Send a topic to the Script Production Engine to write it.',
    ],
    status: 'Partially Implemented',
    limits: 'The 14-step workflow is tracked by hand; nothing is published.',
  },
  'production-real-estate': {
    about: 'Documentaries about places and properties. Planned buildings are always labelled as proposed.',
    steps: ['Create a Real Estate project.', 'Write its script in the Script Production Engine.'],
    status: 'Partially Implemented',
  },
  'music-entertainment': {
    about: 'Virtual artists and original songs, made audio first.',
    steps: ['Read the plan: from artist to release, the music agents and the tools.'],
    status: 'Planned',
    limits: 'Nothing here can make music yet.',
  },
  'production-script-engine': {
    about: 'Writes the script: idea, hooks, scenes, a prompt for each scene, a viral check and a cost estimate. This is the part of AIPOS that works today.',
    steps: [
      'Choose the kind of production and your project.',
      'Describe the idea, or press Give Me 4 Story Ideas.',
      'Pick the length and press Cook Full Script, Hooks, Viral Test & Costing!',
      'Already have a script? Paste it under Use your own script, near the bottom of the page. It is kept word for word. To change it later, paste the corrected text there and choose the script to correct.',
      'Read the viral check, then press Approve Suggestions & Auto Fine-Tune Script, or Approve As-Is & Skip to Costing.',
      'Check the cost, then hand the script to the director.',
    ],
    status: 'Partially Implemented',
    limits: 'Without a Gemini API key it writes from built-in templates. The viral check is a rule of thumb, not a prediction.',
  },
  'character-universe': {
    about: 'Every character with the look that must stay the same. Video Generation adds that look to each shot prompt.',
    steps: ['Read the characters of your projects and their fixed look.'],
    status: 'Partially Implemented',
    limits: 'Characters cannot be added or edited here yet.',
  },
  'video-generation': {
    about: 'Turns an approved script into shots, keeps every video made for them, and finishes the episode: voice track, edit list and the approved cut.',
    steps: [
      'Pick an approved script, choose wide or tall, and press Prepare shots. If the script changes later, press Update shots from the script.',
      'Open a shot, check the prompt and press Copy prompt.',
      'Make the video in Google Flow with your own account and download it.',
      'Press Add video, watch it, then Approve or Reject it with a reason.',
      'Under Finish the episode, press Copy narration, record or generate it, then press Add voice track. Listen to it, and press Set aside if it is not the one to use.',
      'Press Download approved takes, Download edit list and Download draft captions. Edit them with the voice in your editor, then press Add cut.',
      'Watch the cut and approve it. The approved cut is the episode export; press Download the approved export.',
      'Press Review rights in Quality & Rights and record the rights decision. Only a Green decision clears the export for release.',
    ],
    status: 'Partially Implemented',
    limits: 'AIPOS does not connect to Google Flow, voice tools or editors, and spends no credits. Approving accepts the picture, not its rights, and nothing is published.',
  },
  'production-trailer': {
    about: 'Plans trailers and teasers from the scenes of a production, with a limit on spoilers.',
    steps: ['Choose a trailer, pick its moments and set the spoiler limit.', 'Approve it to make a release package.'],
    status: 'Implemented (Demo)',
    limits: 'It works on plans only; no trailer video is cut.',
  },
  'production-campaign': {
    about: 'The promotion plan for a release, from first teaser to premiere.',
    steps: ['Move each campaign item through its stages and approve it.'],
    status: 'Implemented (Demo)',
    limits: 'Nothing is posted anywhere.',
  },
  'clipping-home': {
    about: 'Finds short clips in long content you have the right to use.',
    steps: ['Choose a clipping project and open its stages from the menu.'],
    status: 'Partially Implemented',
    limits: 'It works on transcript text, not on video.',
  },
  'clipping-analysis': {
    about: 'Reads a transcript and finds clip candidates without taking words out of context.',
    steps: ['Paste at least 30 characters of transcript, or press Load Sample Excerpt, then run the analysis.'],
    status: 'Partially Implemented',
    limits: 'Without a Gemini API key it uses a simple built-in method.',
  },
  'clipping-discovery': {
    about: 'Scores clip candidates by how likely they are to hold attention, with the evidence for each score.',
    steps: ['Compare the scores and the reasons behind them.'],
    status: 'Implemented (Demo)',
    limits: 'Scores are estimates, not guarantees.',
  },
  'clipping-hooks': {
    about: 'Opening lines for each clip, taken word for word from the source.',
    steps: ['Pick the hook you prefer for each clip.'],
    status: 'Implemented (Demo)',
  },
  'clipping-reactions': {
    about: 'Real reactions recorded in the source. Anything made up is labelled and never imitates a real person.',
    steps: ['Check which reactions come from the source.'],
    status: 'Implemented (Demo)',
  },
  'clipping-queue': {
    about: 'Where a person approves, rejects or holds each clip before it can be used.',
    steps: ['Read the clip, its timecodes and its rights risk, then approve, reject or press Hold for Rights.'],
    status: 'Partially Implemented',
  },
  'brain-home': {
    about: 'The studio’s knowledge: what AIPOS has learned, where it came from and where it is used.',
    steps: ['Start in the Brain Feeding Centre.'],
    status: 'Partially Implemented',
  },
  'brain-feeding': {
    about: 'Where you give AIPOS new knowledge. Everything given is treated as untrusted until you approve it.',
    steps: [
      'Paste text, a link or a course note.',
      'Check the points it extracted, then press Stage as Proposal.',
      'Approve or reject the proposal.',
    ],
    status: 'Partially Implemented',
    limits: 'Without a Gemini API key it uses a simple built-in extraction. Links are not opened for you.',
  },
  'brain-discovery': {
    about: 'Findings from approved sources that might be worth learning.',
    steps: ['Promote a finding to a proposal if it is useful.'],
    status: 'Implemented (Demo)',
    limits: 'Nothing searches the web on its own yet.',
  },
  'brain-teach': {
    about: 'Turns a technique or quality rule you want AIPOS to follow into a learning proposal with a test plan.',
    steps: ['Describe the skill and save it as a plan.'],
    status: 'Partially Implemented',
  },
  'brain-library': {
    about: 'Approved knowledge, with its versions and any conflicts between records.',
    steps: ['Filter the records, and retire one that is out of date.'],
    status: 'Partially Implemented',
  },
  'brain-lab': {
    about: 'Where proposed knowledge is tested against earlier results before it is used.',
    steps: ['Read the test results of each proposal.'],
    status: 'Implemented (Demo)',
    limits: SAMPLE_TEXT,
  },
  'brain-distribution': {
    about: 'Decides which divisions and projects may use each piece of approved knowledge.',
    steps: ['Choose the scope and press Save Distribution Scope.'],
    status: 'Partially Implemented',
  },
  'provider-registry': {
    about: 'The outside AI tools AIPOS may use, with their terms and whether they have been checked.',
    steps: ['Read each tool’s status.', 'Approve Adapter records your approval; it does not connect the tool.'],
    status: 'Partially Implemented',
    limits: 'No tool is connected; all are mock adapters.',
  },
  library: {
    about: 'Every project and its files, with where each file came from.',
    steps: ['Open a project to see its files.', 'Upload files from the project page.'],
    status: 'Implemented',
  },
  'people-access': {
    about: 'Invite people, choose their role and the projects they can open. Only the Owner sees this page.',
    steps: ['Invite someone by email and choose their role and projects.', 'Edit or remove a member at any time.'],
    status: 'Implemented',
  },
  'quality-rights': {
    about: 'Green, amber or red rights status for each piece of work, and the human review that clears it.',
    steps: ['Open a record, write the review and press Save Human Review.', 'Hold publication while a risk is open.'],
    status: 'Partially Implemented',
  },
  'cost-usage': {
    about: 'What each project may spend, what it has reserved and what it has spent. Nothing is topped up without your approval.',
    steps: ['Check each project against its cap.', 'Approve or refuse spending that goes over it.'],
    status: 'Partially Implemented',
    limits: 'No real payments are made; costs are estimates.',
  },
  settings: {
    about: 'Who may do what, the status of every feature, and the audit log of every action.',
    steps: ['Search the audit log, or filter it by outcome.'],
    status: 'Implemented',
  },
};

/** What each menu section is for and how to work through it, by its label in the menu. */
export const SECTION_GUIDE: Record<string, { about: string; how: string }> = {
  Command: {
    about: 'Your overview of the whole studio: projects, approvals, alerts, the 31 divisions and the AI departments.',
    how: 'Start every session on the Studio Command Centre. Go to the other pages here when you want the full list of divisions or agents.',
  },
  Productions: {
    about: 'One studio for each kind of video AIPOS makes: movies, documentaries, cartoons, faceless content, real estate documentaries and music.',
    how: 'Pick the kind of video you want to make, create a project of that kind, then use the Studio Tools to write and make it.',
  },
  'Studio Tools': {
    about: 'The tools a production goes through, in order: idea, script, characters, storyboard, video, sound, subtitles, editing, ads, trailer and campaign.',
    how: 'Work from top to bottom. Today the Script Production Engine and Video Generation do real work; the others are plans or show sample results.',
  },
  Business: {
    about: 'How the studio will earn money: monetisation, marketing, the ad network, affiliates and customers.',
    how: 'Nothing here works yet. Each page explains what it will do and what has to exist first.',
  },
  'Audience & Community': {
    about: 'Understanding viewers, building a community, teaching through the AI Academy, and ideas for later.',
    how: 'Nothing here works yet. Read each page for the plan.',
  },
  'Clipping Studio': {
    about: 'Turns long content you have the right to use into short clips, without taking words out of context.',
    how: 'Go through the pages in order: analyse a transcript, compare the moments, choose hooks, check reactions, then approve clips in the review queue.',
  },
  'AIPOS Brain Centre': {
    about: 'What AIPOS knows and learns. Nothing learned is used until you approve it, and you decide where it may be used.',
    how: 'Feed knowledge in the Brain Feeding Centre, approve or reject what it proposes, then choose where approved knowledge may be used.',
  },
  Operations: {
    about: 'Running the studio safely: outside tools, files, people, rights, costs, data, monitoring and the audit log.',
    how: 'Visit these when you need them: People & Access to invite someone, Quality & Rights before anything is released, Cost & Usage to watch spending.',
  },
};
