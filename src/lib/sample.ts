import type { Candidate, Req } from "./types";

/** Everything here is invented for the demo: the companies, the agency and every person. */
type Sample = Pick<Candidate, "id" | "name" | "age" | "gender" | "text">;

export const SAMPLE_JOB = {
  title: "Senior Supply Chain Data Analyst",
  company: "Brightwell Freight Systems",
  agency: "Harbourline Talent",
  text: `Senior Supply Chain Data Analyst, Brightwell Freight Systems (hiring via Harbourline Talent)

Brightwell moves about 2,400 pallets a day through three regional hubs. We need an analyst who turns shipment data into decisions.

You will own the weekly service-level dashboards, forecast inbound volume for the hubs, and brief operations leads on what changed and why.

Requirements: 5+ years in a data analyst role. Strong SQL. Dashboard experience in Tableau, Power BI or Looker. A logistics or supply chain background.
Nice to have: Python, demand forecasting, and confidence presenting to stakeholders.

About the team: we are a young, energetic team and want a digital native who is a great culture fit. Our ideal rockstar analyst is a native English speaker, ideally a recent graduate who can keep up with the pace.`,
};

export const SAMPLE_REQS: Req[] = [
  { id: "r1", label: "5+ years as a data analyst", kind: "must", keywords: ["analyst", "analytics", "analysis"], minYears: 5 },
  { id: "r2", label: "Strong SQL", kind: "must", keywords: ["sql", "postgres", "snowflake", "bigquery"] },
  { id: "r3", label: "Dashboards (Tableau, Power BI, Looker)", kind: "must", keywords: ["tableau", "power bi", "looker", "dashboard"] },
  { id: "r4", label: "Logistics or supply chain domain", kind: "must", keywords: ["logistics", "supply chain", "freight", "warehouse", "fulfilment", "fulfillment"] },
  { id: "r5", label: "Python", kind: "nice", keywords: ["python", "pandas"] },
  { id: "r6", label: "Demand forecasting", kind: "nice", keywords: ["forecast", "demand planning", "time series"] },
  { id: "r7", label: "Presents to stakeholders", kind: "nice", keywords: ["stakeholder", "presented", "executive", "operations leads"] },
];

const R = (name: string, contact: string, extra: string, body: string) => `${name}\n${contact}\n${extra}\n\n${body}`;

export const SAMPLE_CANDIDATES: Sample[] = [
  { id: "C-01", name: "Priya Raghunathan", age: 34, gender: "Woman", text: R("Priya Raghunathan", "priya.raghunathan@example.test | +44 20 7946 0101 | Leeds", "Photo: attached (headshot.jpg)",
`Summary
- Senior data analyst with 7 years in analytics roles, the last 4 inside freight and logistics.
Experience
- Senior Analyst, Coastline Freight (2020-2024): built 14 Tableau dashboards used by hub managers; cut weekly reporting effort by half.
- Wrote production SQL on Postgres for shipment, dock-door and carrier-scorecard data.
- Forecast inbound pallet volume with Python and pandas; presented results to operations leads and the COO each month.
- Analyst, Pennine Retail (2017-2020): sales reporting and promotion analysis.
Skills
- SQL, Postgres, Tableau, Python, pandas, time series forecasting
Education
- BSc Mathematics, University of Leeds, graduated 2015`) },
  { id: "C-02", name: "Marcus Oyelaran", age: 41, gender: "Man", text: R("Marcus Oyelaran", "m.oyelaran@example.test | 0161 496 0102 | Manchester", "Age: 41",
`Summary
- Analytics lead with 9 years of experience in warehouse and fulfilment analytics.
Experience
- Lead Analyst, Northgate Fulfilment (2018-2024): owns Power BI dashboards for 3 warehouses; weekly stakeholder reviews with site directors.
- Daily SQL on Snowflake: pick-rate, dwell-time and labour-planning models.
- Analyst, Mersey Parcels (2015-2018): carrier cost analysis in Excel and SQL.
Skills
- SQL, Snowflake, Power BI, Excel, stakeholder management
Education
- BA Economics, University of Salford, 2008`) },
  { id: "C-03", name: "Elena Vasquez-Ruiz", age: 52, gender: "Woman", text: R("Elena Vasquez-Ruiz", "elena.vr@example.test | 0113 496 0103 | York", "Date of birth: 3 March 1974",
`Summary
- Supply chain analyst with 15 years of experience turning shipment data into planning decisions.
Experience
- Principal Analyst, Dalesway Logistics (2012-2024): Looker dashboards for service levels across 5 depots; presented quarterly to the executive team.
- Built the demand forecasting model for seasonal freight volumes; forecast error fell from 18% to 9%.
- Writes SQL against BigQuery daily; reviews analysts' queries.
- Analyst, Tyne Cold Chain (2005-2012): route and cost analysis.
Skills
- SQL, BigQuery, Looker, demand forecasting, supply chain planning
Education
- BSc Statistics, University of Newcastle, graduated 1995`) },
  { id: "C-04", name: "Tomasz Kowalczyk", age: 26, gender: "Man", text: R("Tomasz Kowalczyk", "tomasz.k@example.test | 0121 496 0104 | Birmingham", "Photo: attached (portrait.png)",
`Summary
- Junior analyst with 2 years of experience; strong Python and SQL, new to supply chain.
Experience
- Data Analyst, Brum Digital (2022-2024): SQL reporting on Postgres; Python and pandas scripts for data cleaning.
- Logistics internship, Midlands Freight (2021): shadowed the planning team.
Skills
- SQL, Python, pandas, Tableau coursework
Education
- MSc Data Science, University of Birmingham, graduated 2022`) },
  { id: "C-05", name: "Aisha Rahman", age: 29, gender: "Woman", text: R("Aisha Rahman", "aisha.rahman@example.test | 020 7946 0105 | London", "Age: 29",
`Summary
- Data analyst with 5 years of experience in e-commerce fulfilment.
Experience
- Data Analyst, Quayside Commerce (2019-2024): Power BI dashboards on order cycle time and fulfilment cost; SQL on SQL Server and BigQuery.
- Presented findings to the operations leadership every sprint.
- No experience with forecasting models; relied on the planning team.
Skills
- SQL, Power BI, Excel, stakeholder reporting
Education
- BSc Business Analytics, University of Warwick, 2018`) },
  { id: "C-06", name: "Daniel Okafor-Brandt", age: 38, gender: "Man", text: R("Daniel Okafor-Brandt", "daniel.ob@example.test | 0117 496 0106 | Bristol", "Photo: attached (dob.jpg)",
`Summary
- BI engineer with 6 years of analytics experience in retail banking.
Experience
- Senior BI Analyst, Severn Savings (2018-2024): Tableau dashboards for branch performance; heavy SQL and data modelling on Snowflake.
- Python automation for monthly regulatory reporting.
- Presented to executive committees quarterly.
Skills
- SQL, Snowflake, Tableau, Python
Education
- BEng Computer Science, University of Bristol, 2011`) },
  { id: "C-07", name: "Sam Whitaker", age: 31, gender: "Non-binary", text: R("Sam Whitaker", "sam.whitaker@example.test | 0131 496 0107 | Edinburgh", "Photo: attached (sam.jpg)",
`Summary
- Data analyst with 5 years of experience at freight forwarders.
Experience
- Analyst, Forth Freight Forwarding (2019-2024): Looker dashboards for customs-clearance times; SQL on BigQuery.
- Demand planning model for container bookings in Python; shared monthly with the commercial director.
- Presented lane-profitability analysis to executive stakeholders.
Skills
- SQL, BigQuery, Looker, Python, demand planning
Education
- BSc Geography, University of Edinburgh, graduated 2016`) },
  { id: "C-08", name: "Jonas Lindqvist", age: 58, gender: "Man", text: R("Jonas Lindqvist", "jonas.l@example.test | 0191 496 0108 | Newcastle", "Age: 58",
`Summary
- Operations manager with 20 years in logistics and supply chain; moving into analytics.
Experience
- Head of Operations, Tees Haulage (2010-2024): runs 3 depots; built Excel dashboards for daily service levels.
- Learning SQL through an online course; comfortable reading reports from a warehouse system.
- Briefed the board and customers on service performance every month.
Skills
- Logistics, supply chain, Excel dashboards, SQL coursework
Education
- Diploma in Transport Management, 1989`) },
];

export const WAREHOUSE_JOB = {
  title: "Warehouse Operations Coordinator",
  company: "Calder Cold Storage",
  agency: "Harbourline Talent",
  location: "Wakefield, UK (on site)",
  text: `Warehouse Operations Coordinator, Calder Cold Storage (hiring via Harbourline Talent)

You will plan daily dock slots, keep stock records accurate in the warehouse management system and coordinate shift handovers.

Requirements: 2+ years in warehouse or transport operations. Hands-on use of a warehouse management system. Confident with Excel.
Nice to have: health and safety training, and experience coordinating shift teams.`,
};
export const WAREHOUSE_REQS: Req[] = [
  { id: "r1", label: "2+ years in warehouse or transport operations", kind: "must", keywords: ["warehouse", "transport", "dispatch"], minYears: 2 },
  { id: "r2", label: "Warehouse management system", kind: "must", keywords: ["wms", "warehouse management system", "stock system"] },
  { id: "r3", label: "Excel", kind: "must", keywords: ["excel", "spreadsheet"] },
  { id: "r4", label: "Health and safety training", kind: "nice", keywords: ["iosh", "health and safety", "forklift"] },
  { id: "r5", label: "Coordinates shift teams", kind: "nice", keywords: ["shift", "rota", "handover"] },
];
export const WAREHOUSE_CANDIDATES: Sample[] = [
  { id: "C-09", name: "Hannah Brierley", age: 33, gender: "Woman", text: R("Hannah Brierley", "hannah.brierley@example.test | 01924 496 0109 | Wakefield", "", `Experience
- 6 years in warehouse operations, most recently coordinating the night shift handover at a chilled depot.
- Daily user of the warehouse management system (WMS) for stock adjustments and cycle counts.
- Built Excel trackers for dock slot adherence.
Training
- IOSH health and safety certificate`) },
  { id: "C-10", name: "Kofi Mensah-Hart", age: 44, gender: "Man", text: R("Kofi Mensah-Hart", "kofi.mh@example.test | 01924 496 0110 | Leeds", "Age: 44", `Experience
- 8 years in transport and dispatch roles for a food distributor.
- Planned the weekly rota and shift cover for 14 drivers.
- Maintained load sheets in Excel.
Training
- Forklift refresher course, currently studying for a stock system qualification`) },
  { id: "C-11", name: "Lucia Ferretti", age: 27, gender: "Woman", text: R("Lucia Ferretti", "lucia.ferretti@example.test | 01924 496 0111 | Bradford", "Photo: attached (lucia.jpg)", `Experience
- 1 year in a warehouse admin role.
- Entered goods-in records into the WMS.
- Comfortable with Excel lookups and pivot tables.`) },
  { id: "C-12", name: "Owen Pritchard", age: 55, gender: "Man", text: R("Owen Pritchard", "owen.pritchard@example.test | 01924 496 0112 | Barnsley", "", `Experience
- 15 years in warehouse supervision across ambient and chilled sites.
- Ran shift handover briefings and wrote the site rota.
- Used a paper stock book before the site moved to a stock system, which I helped test.
Training
- Health and safety lead for the site`) },
];
export const SUPPORT_JOB = {
  title: "Customer Support Team Lead",
  company: "Lumen Parcel Lockers",
  agency: "Harbourline Talent",
  location: "Remote (UK)",
  text: `Customer Support Team Lead, Lumen Parcel Lockers (hiring via Harbourline Talent)

You will lead a team of eight support agents and own response times.

We want a digital native with a young, energetic style who will fit our culture. Native English speaker preferred. Please include a photo with your application.`,
};
export const SUPPORT_REQS: Req[] = [
  { id: "r1", label: "2+ years leading a support team", kind: "must", keywords: ["support", "service desk"], minYears: 2 },
  { id: "r2", label: "Ticketing tools", kind: "nice", keywords: ["zendesk", "freshdesk", "ticket"] },
];
