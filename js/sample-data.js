/* ==========================================================================
   sample-data.js
   A realistic resume used by the "Load sample" button.
   Pure data only — no logic here, so it is easy to edit or replace.
   ========================================================================== */

window.SAMPLE_RESUME = {
  template: 'modern',
  accent: '#2563eb',

  personal: {
    fullName: 'Sagar Chandpa',
    jobTitle: 'Frontend Developer',
    email: 'sagar.chandpa@example.com',
    phone: '+91 98765 43210',
    location: 'Bhavnagar, Gujarat, India',
    website: '',
    links: 'linkedin.com/in/sagarchandpa, github.com/sagarchandpa'
  },

  summary:
    'Frontend developer with 2+ years of experience building responsive, accessible web ' +
    'applications in HTML, CSS and JavaScript. Comfortable owning a feature end to end, ' +
    'from UI implementation to performance tuning and release.',

  experience: [
    {
      role: 'Frontend Developer',
      company: 'Nexa Softtech',
      location: 'Ahmedabad, India',
      start: 'Jul 2024',
      end: 'Present',
      summary:
        'Built and maintained the customer dashboard used by 12,000+ monthly users.\n' +
        'Reduced initial page load time by 38% through lazy loading and image compression.\n' +
        'Introduced a shared component library that cut new-screen build time by about 30%.'
    },
    {
      role: 'Web Development Intern',
      company: 'Bluewave Studio',
      location: 'Bhavnagar, India',
      start: 'Jan 2024',
      end: 'Jun 2024',
      summary:
        'Converted Figma designs into pixel-accurate responsive pages for 9 client websites.\n' +
        'Wrote reusable form validation and accessibility fixes adopted across projects.'
    }
  ],

  education: [
    {
      degree: 'B.E. in Computer Engineering',
      school: 'Gujarat Technological University',
      location: 'Gujarat, India',
      start: '2020',
      end: '2024',
      details: 'CGPA 8.4 / 10 · Final year project: offline-first study planner (PWA)'
    },
    {
      degree: 'Higher Secondary (Science)',
      school: 'Shree Vidya Mandir',
      location: 'Bhavnagar, India',
      start: '2018',
      end: '2020',
      details: 'Percentage 87%'
    }
  ],

  skills: [
    { category: 'Languages', items: 'HTML5, CSS3, JavaScript (ES6+), SQL' },
    { category: 'Frameworks & Tools', items: 'Git, GitHub, Vite, Bootstrap, Figma' },
    { category: 'Practices', items: 'Responsive design, accessibility (WCAG), performance budgets' }
  ],

  projects: [
    {
      name: 'Resume Builder',
      tech: 'HTML, CSS, JavaScript',
      link: 'github.com/sagarchandpa/resume-builder',
      description:
        'Browser-only resume builder with live A4 preview, three templates and JSON import/export. No backend, all data stays on the device.'
    },
    {
      name: 'Study Planner PWA',
      tech: 'JavaScript, Service Workers',
      link: '',
      description:
        'Offline-first task planner with installable app shell and local storage sync, used by 200+ classmates.'
    }
  ]
};
