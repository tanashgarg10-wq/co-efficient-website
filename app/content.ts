export type SkillLevel = 'Beginner' | 'Intermediate' | 'All levels';
export type LearningMode = 'alone' | 'group';
export interface Founder { name: string; role: 'Co-founder'; photo: string | null; bio: string; }
export interface LearningGroup {
  id: string; topic: string; title: string; goal: string; level: SkillLevel;
  hours: number; frequency: string; description: string; activities: string[];
  example: true;
}
export interface RoadmapInput { goal: string; level: string; duration: number; hours: number; mode: string; }
export interface RoadmapWeek {
  week: number; title: string; milestone: string; tasks: string[];
  discussion: string; checkpoint: string;
}
export interface DemoRoadmap {
  title: string; label: string; isDemo: true; explanation: string;
  input: RoadmapInput; topic: string; duration: number; hours: number;
  totalHours: number; timeBudget: string; caution: string; weeks: RoadmapWeek[];
}
export interface SiteContent {
  brand: string; headline: string; intro: string; mission: string; footerMission: string;
  phone: string; phoneHref: string;
  founders: Founder[]; socials: { Instagram: string; LinkedIn: string; YouTube: string };
  navigation: { label: string; href: string }[];
  howItWorks: { title: string; description: string }[];
  aims: { title: string; description: string }[];
  privacy: { join: string; proposal: string; contact: string; roadmap: string };
}

export const interests = ['Coding', 'Robotics', 'Design', 'Entrepreneurship', 'Public speaking', 'Creative writing'];
export const siteContent: SiteContent = {
  brand: 'Co-efficient',
  headline: 'Find your people. Learn together. Go further.',
  intro: 'Find learners who share your interests. Set a goal together, make a plan, and turn a little progress each week into something meaningful.',
  mission: 'To make learning more collaborative, structured, and approachable through peer support, shared accountability, and guidance.',
  footerMission: 'Shared interests. Meaningful goals. A little further, together.',
  phone: '720-444-5410',
  phoneHref: 'tel:7204445410',
  founders: [
    { name: 'Tanash Garg', role: 'Co-founder', photo: '/images/tanash-garg.webp', bio: '' },
    { name: 'Juhi Mundra', role: 'Co-founder', photo: '/images/juhi-mundra.webp', bio: '' },
  ],
  socials: { Instagram: '', LinkedIn: '', YouTube: '' },
  navigation: [
    { label: 'Our story', href: '/aim' }, { label: 'Groups', href: '/groups' },
    { label: 'Our team', href: '/team' }, { label: 'Contact', href: '/contact' },
  ],
  howItWorks: [
    { title: 'Choose your interests.', description: 'Start with something you are curious about, or a skill you want to build.' },
    { title: 'Connect with learners who share your goals.', description: 'Look for a small group with a compatible starting point and pace.' },
    { title: 'Build a learning roadmap.', description: 'Break your shared goal into manageable weeks and tangible milestones.' },
    { title: 'Meet weekly, help each other, and track progress.', description: 'Share what worked, ask for help, and choose the next small step.' },
  ],
  aims: [
    { title: 'Start with common ground', description: 'Connect through shared interests and curiosity.' },
    { title: 'Make the goal clear', description: 'Choose something meaningful to work towards together.' },
    { title: 'Give help. Ask for help.', description: 'Share resources, discuss ideas, and offer thoughtful feedback. You do not need to be an expert to contribute.' },
    { title: 'Build a weekly rhythm', description: 'Use regular check-ins to stay consistent and make room for changing plans.' },
    { title: 'Learn from new perspectives', description: 'Planned monthly mentor sessions will bring practical insights and space for questions.' },
    { title: 'Connect beyond the task', description: 'Occasional meetups will make room for friendships and professional connections.' },
  ],
  privacy: {
    join: 'The Co-efficient team uses your name, email, WhatsApp number, city, occupation, and learning preferences to manage your registration and contact you about the community. Your details are not published on this website.',
    proposal: 'The Co-efficient team uses your contact details and proposal to discuss the group you would like to start. Sending a proposal does not create a public listing or confirm a group.',
    contact: 'The Co-efficient team uses your name, email, optional phone number, and message to respond to your enquiry. Your contact details are not published.',
    roadmap: 'Your roadmaps and progress are saved privately to your Co-efficient account. Do not include sensitive information in your learning goal.',
  },
};

export const groups: LearningGroup[] = [
  {
    id: 'first-website', topic: 'Coding', title: 'Build your first website',
    goal: 'Create a simple, accessible personal website using HTML and CSS.',
    level: 'Beginner', hours: 3, frequency: 'Weekly check-in', example: true,
    description: 'An example group for learners who want to understand the web by making something small and useful. No coding experience needed.',
    activities: ['Explore HTML structure and CSS layout', 'Build and review one page at a time', 'Test the site on a phone and with a keyboard'],
  },
  {
    id: 'robotics-lab', topic: 'Robotics', title: 'Small robots, big questions',
    goal: 'Prototype a sensor-driven robot in a simulator or with equipment you already have.',
    level: 'Beginner', hours: 4, frequency: 'Weekly check-in', example: true,
    description: 'An example group for exploring how sensors, code, and movement fit together. A simulator provides a starting point without buying hardware.',
    activities: ['Explore a simple sensor and controller', 'Test one behaviour in a simulator', 'Document experiments and troubleshoot together'],
  },
  {
    id: 'design-studio', topic: 'Design', title: 'Design with intention',
    goal: 'Turn one everyday problem into a small, testable interface prototype.',
    level: 'Beginner', hours: 3, frequency: 'Weekly check-in', example: true,
    description: 'An example group for practising clear visual communication, understanding a user need, and making a prototype that invites feedback.',
    activities: ['Define a problem and sketch possible solutions', 'Build a simple interaction in a design tool', 'Review readability, flow, and accessibility'],
  },
  {
    id: 'idea-workshop', topic: 'Entrepreneurship', title: 'From idea to experiment',
    goal: 'Clarify a problem, map assumptions, and design a small test of an idea.',
    level: 'All levels', hours: 2, frequency: 'Weekly check-in', example: true,
    description: 'An example group for people with a question or an early idea. Focus on learning from evidence before investing in a large solution.',
    activities: ['Write a clear problem statement', 'Prepare neutral questions for potential users', 'Review evidence and choose the next experiment'],
  },
  {
    id: 'speak-up', topic: 'Public speaking', title: 'Find your speaking voice',
    goal: 'Prepare and practise a clear three-minute talk on a topic you care about.',
    level: 'All levels', hours: 2, frequency: 'Weekly practice and check-in', example: true,
    description: 'An example group for practising in a supportive setting, listening closely, and giving specific, constructive feedback.',
    activities: ['Shape one message into a short outline', 'Practise delivery and record a rehearsal', 'Give feedback on clarity, pacing, and structure'],
  },
  {
    id: 'story-circle', topic: 'Creative writing', title: 'The story circle',
    goal: 'Draft and revise a short story through regular writing and peer feedback.',
    level: 'Intermediate', hours: 3, frequency: 'Weekly writing check-in', example: true,
    description: 'An example group for writers with a little practice who want a steady rhythm and fresh perspectives on their drafts.',
    activities: ['Explore character, setting, and a central tension', 'Write a small section each week', 'Exchange focused feedback and revise deliberately'],
  },
];

interface TopicPath {
  topic: string; test: RegExp; artifact: string;
  study: string[]; practice: string[]; discussion: string[];
}
const paths: TopicPath[] = [
  { topic: 'Coding', test: /\b(code|coding|programming|website|web|html|css|javascript|python|software|app|react)\b/i,
    artifact: 'a small working program or page',
    study: ['Read one introductory example and identify its inputs and outputs', 'Study the basic syntax or page structure you need', 'Trace a small working example line by line', 'Explore one way to test or debug your work', 'Review usability, clarity, and a common failure case', 'Review what you built and the concepts you can explain'],
    practice: ['Set up a tool and run or display the smallest possible example', 'Modify the example and explain what changed', 'Build one small feature from a written checklist', 'Test that feature and record one bug and its fix', 'Improve one part of the project using feedback', 'Prepare a working version with brief instructions and one honest limitation'],
    discussion: ['What is the smallest useful result we can build?', 'Which concept was hardest to explain?', 'Can someone else follow our approach?', 'What did our tests reveal?', 'Which improvement would help a real user?', 'What can we demonstrate, and what still needs practice?'],
  },
  { topic: 'Robotics', test: /\b(robot|robots|robotics|arduino|sensor|electronics|microcontroller)\b/i,
    artifact: 'a documented sensor-and-response prototype',
    study: ['Explore a simulator and a simple sensor-and-response example', 'Read how one sensor and controller exchange information', 'Trace the control logic for one simple behaviour', 'Learn how to observe and record an unexpected result', 'Review the limits of your simulation or hardware setup', 'Review the system diagram and your experiment notes'],
    practice: ['Choose a simulator or suitable existing equipment and define one safe behaviour', 'Read a sensor value in a simulator and record what changes it', 'Connect one input to one simulated response', 'Test three conditions and record the results', 'Adjust one parameter and compare before and after', 'Demonstrate the prototype and document how to reproduce it'],
    discussion: ['Which behaviour is small enough to explore first?', 'What do the readings tell us?', 'How does the control logic respond?', 'When did the system behave unexpectedly?', 'What improved and what stayed uncertain?', 'What would we need to test beyond this prototype?'],
  },
  { topic: 'Design', test: /\b(design|ux|ui|figma|prototype|interface|typography)\b/i,
    artifact: 'a small interface prototype with feedback notes',
    study: ['Look closely at one everyday interface and the problem it solves', 'Explore hierarchy, contrast, and a simple user flow', 'Review a basic wireframe or component example', 'Learn how to ask for specific, neutral feedback', 'Review readability and keyboard-friendly interaction principles', 'Review the design decisions behind your prototype'],
    practice: ['Define one user need and sketch a possible flow', 'Make a low-fidelity layout for one screen', 'Link a few screens into one small task', 'Ask a peer to try the task, or walk through it step by step', 'Revise one confusing part and note why', 'Present the prototype with its purpose, changes, and limitations'],
    discussion: ['Who is this for and what are they trying to do?', 'Where should attention go first?', 'Can someone follow the flow without an explanation?', 'What did feedback reveal?', 'Which revision made the biggest difference?', 'What would we test next?'],
  },
  { topic: 'Entrepreneurship', test: /\b(entrepreneur|entrepreneurship|business|startup|start-up|venture|product idea)\b/i,
    artifact: 'a small idea experiment and an evidence summary',
    study: ['Explore the difference between a problem and an assumed solution', 'Read an example of a clear, testable assumption', 'Review neutral interview questions or a simple experiment', 'Explore how to separate observations from interpretations', 'Review the limits of a small sample of evidence', 'Review what supports or challenges the original idea'],
    practice: ['Write a problem statement and list three assumptions', 'Choose one assumption and define a small test', 'Draft neutral questions or an experiment with a clear observation', 'Run a manageable test with consenting participants, or rehearse the method', 'Summarise the evidence and revise one assumption', 'Share a one-page brief with findings, unknowns, and the next test'],
    discussion: ['What are we assuming about the problem?', 'What evidence would change our mind?', 'Are our questions leading people towards an answer?', 'What did we actually observe?', 'What can this evidence reasonably tell us?', 'Should the next step be to continue, change direction, or learn more?'],
  },
  { topic: 'Public speaking', test: /\b(speak|speaking|speech|presentation|presenting|communication|talk)\b/i,
    artifact: 'a short, rehearsed talk and a reflection',
    study: ['Listen to a short talk and identify its central message', 'Explore a simple opening, middle, and closing structure', 'Study an example of clear phrasing and supporting details', 'Explore pacing, pauses, and constructive feedback', 'Review how to adapt your talk to its audience', 'Review the difference between preparation and memorisation'],
    practice: ['Choose one message and record a one-minute starting attempt privately', 'Write an outline with one clear example', 'Rehearse a short draft and time it', 'Record or share a rehearsal and identify one specific improvement', 'Revise and rehearse the part that needs the most attention', 'Deliver or record a short talk and compare it with your starting attempt'],
    discussion: ['What do we want a listener to remember?', 'Does each part support the central message?', 'Where did the message become clearer or less clear?', 'What specific feedback would be useful?', 'How has the delivery changed?', 'What would we like to practise next?'],
  },
  { topic: 'Creative writing', test: /\b(write|writing|writer|story|stories|novel|fiction|poem|poetry)\b/i,
    artifact: 'a short draft revised with focused feedback',
    study: ['Read a short piece and notice one craft choice', 'Explore character, setting, and a central tension', 'Study how a scene creates movement or change', 'Review one approach to useful writing feedback', 'Explore revision at sentence and scene level', 'Review the choices that shaped your latest draft'],
    practice: ['Choose a small premise and write a short opening without polishing it', 'Sketch a beginning, a turning point, and an ending', 'Draft one scene or section in a timed writing session', 'Share an excerpt with consent or read it aloud and note unclear passages', 'Revise one scene using a specific observation', 'Prepare a short complete draft and a note about your revisions'],
    discussion: ['What makes us curious about this idea?', 'What changes for the character or reader?', 'Which moment feels most vivid?', 'What feedback would help the writer most?', 'Which revision improved the piece?', 'What did we discover about our writing process?'],
  },
];
const generic: TopicPath = {
  topic: 'Your learning goal', test: /./, artifact: 'a small, tangible piece of work that shows your progress',
  study: ['Find one introductory resource and check that it fits your starting point', 'Explore the first concept or technique your goal depends on', 'Study a worked example and explain its steps', 'Learn one way to check the quality of your work', 'Review an area where feedback showed a gap', 'Review the ideas you can now explain in your own words'],
  practice: ['Define a small outcome and make a first attempt', 'Try one short exercise and note the result', 'Make a small piece of work using what you have practised', 'Test your work against your original criteria', 'Improve one part after feedback or self-review', 'Prepare a tangible result and record what you would learn next'],
  discussion: ['What would a useful first step look like?', 'Which part needs a different explanation?', 'What can we show from this week?', 'How can we tell whether it works?', 'What changed after feedback?', 'What is our next manageable goal?'],
};

/** Deterministic demo template. This function does not call AI or assess a learner's competence. */
export function makeDemoRoadmap(raw: RoadmapInput): DemoRoadmap {
  const duration = Math.min(12, Math.max(2, Math.round(Number(raw.duration) || 6)));
  const hours = Math.min(40, Math.max(0.5, Number(raw.hours) || 3));
  const goal = String(raw.goal || 'Explore a new skill').trim().slice(0, 500);
  const input = { ...raw, goal, duration, hours };
  const path = paths.find(item => item.test.test(goal)) || generic;
  const totalMinutes = Math.round(hours * 60);
  const studyMinutes = Math.floor(totalMinutes * 0.25);
  const reviewMinutes = Math.floor(totalMinutes * 0.2);
  const practiceMinutes = totalMinutes - studyMinutes - reviewMinutes;
  const group = /group|together|peer/i.test(raw.mode);
  const advanced = /intermediate|advanced|experienced/i.test(raw.level);
  const phaseTitles = ['Choose a small, clear outcome', 'Build the foundations', 'Put the idea into practice', 'Test, discuss, and learn', 'Make one thoughtful improvement', 'Share your progress and next step'];
  const phaseMilestones = [
    'A scoped goal, a starting example, and a short list of questions.',
    'One completed foundation exercise and notes in your own words.',
    'A first version you can show or explain.',
    'A record of what worked, what did not, and what needs attention.',
    'An improved version with a clear reason for the change.',
    `A tangible outcome: ${path.artifact}.`,
  ];
  const weeks: RoadmapWeek[] = Array.from({ length: duration }, (_, index) => {
    const phase = index === 0 ? 0 : index === duration - 1 ? 5 : Math.min(4, Math.max(1, Math.floor(index / (duration - 1) * 5)));
    const repeated = index > 1 && Math.floor((index - 1) / (duration - 1) * 5) === phase;
    const practice = repeated ? `Repeat with a slightly different example: ${path.practice[phase].charAt(0).toLowerCase()}${path.practice[phase].slice(1)}` : path.practice[phase];
    const study = advanced && phase < 2 ? `${path.study[phase]}; skip familiar material and record one gap` : path.study[phase];
    return {
      week: index + 1,
      title: repeated ? `${phaseTitles[phase]} — another small step` : phaseTitles[phase],
      milestone: repeated ? 'A second example or revision, with a note about what changed.' : phaseMilestones[phase],
      tasks: [
        `${study} (${studyMinutes} min)`,
        `${practice} (${practiceMinutes} min)`,
        `${group ? 'Meet with your group: share progress, one difficulty, one request for help, and your next step' : 'Review your progress: record one success, one difficulty, and your next step'} (${reviewMinutes} min)`,
      ],
      discussion: path.discussion[phase],
      checkpoint: index === duration - 1
        ? 'Compare the result with your starting point. Record remaining questions and choose whether to continue, change the goal, or take a break.'
        : `Check your time and energy before week ${index + 2}. If the work did not fit, shrink the task, repeat this week, or extend the plan.`,
    };
  });
  return {
    title: goal, label: 'Demo roadmap · structured template', isDemo: true,
    explanation: 'This is a rule-based example using a topic template and your time budget. It is not AI-generated and does not assess whether your full goal is achievable.',
    input, topic: path.topic, duration, hours, totalHours: duration * hours,
    timeBudget: `${hours} hours per week: ${studyMinutes} minutes to explore, ${practiceMinutes} minutes to practise, and ${reviewMinutes} minutes for ${group ? 'a peer check-in' : 'reflection'}.`,
    caution: `${duration < 4 || hours < 2 ? 'With a short time budget, treat this as a first exploration. ' : ''}Aim for ${path.artifact}, not mastery. Adjust the scope to your starting point; take longer when you need to. ${group ? 'Agree on a meeting time that fits everyone’s availability.' : 'You can invite a peer to give feedback when you are ready.'}`,
    weeks,
  };
}

