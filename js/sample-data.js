/* ==========================================================================
   sample-data.js
   A realistic resume used by the "Load sample" button.
   Pure data only — no logic here, so it is easy to edit or replace.

   Only confirmed information is filled in. Employer names, the institution,
   grades and achievements are not known, so those fields are left empty rather
   than invented — the app skips empty parts instead of printing blanks.
   ========================================================================== */

window.SAMPLE_RESUME = {
  template: 'modern',
  accent: '#2563eb',

  personal: {
    fullName: 'Sagar Chandpa',
    jobTitle: 'Web Designer / Front-End Developer',
    email: 'sagar.chandpa@example.com',
    phone: '',
    location: 'Rajkot, Gujarat, India',
    website: '',
    links: 'github.com/sagarchandpa'
  },

  summary:
    'Web designer and front-end developer based in Rajkot, Gujarat, building responsive ' +
    'websites and web interfaces in HTML, CSS and JavaScript. Working knowledge of Angular, ' +
    'TypeScript and DevExtreme alongside jQuery and Bootstrap, with backend experience in ' +
    'PHP and MySQL.',

  experience: [
    {
      role: 'Front-End Developer',
      company: '',
      location: 'Rajkot, Gujarat, India',
      start: 'Aug 2022',
      end: 'Present',
      summary:
        'Building and maintaining responsive web interfaces in HTML, CSS and JavaScript.\n' +
        'Working with jQuery, Bootstrap and Angular on client-side interfaces.\n' +
        'Implementing designs in close collaboration with the design team.'
    }
  ],

  education: [
    {
      degree: 'B.Tech in Computer Engineering',
      school: '',
      location: 'Gujarat, India',
      start: '',
      end: '2023',
      details: ''
    }
  ],

  skills: [
    { category: 'Languages', items: 'HTML, CSS, JavaScript, TypeScript' },
    { category: 'Frameworks & Libraries', items: 'jQuery, Bootstrap, Swiper, Angular, DevExtreme' },
    { category: 'Programming', items: 'C, C++, C#, Java, Python, PHP' },
    { category: 'Databases', items: 'MySQL, SQLite' }
  ],

  projects: [
    {
      name: 'Resume Builder',
      tech: 'HTML, CSS, JavaScript',
      link: 'github.com/sagarchandpa/resume-builder',
      description:
        'Browser-only resume builder with live A4 preview, three templates and JSON import/export. No backend, all data stays on the device.'
    }
  ]
};
