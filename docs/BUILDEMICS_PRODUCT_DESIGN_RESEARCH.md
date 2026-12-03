# Buildemics.com — Senior Product Design Review

**Reviewed:** 2026-12-03

**Scope:** Public marketing site, programme and audience pages, application entry, and the product context documented in this workspace.
**Method:** Playwright/Chrome review at desktop (1440 px) and mobile (390 px), route checks, homepage and application interaction checks, plus review of linked programme information. No application was submitted and no private account was created.

## Executive assessment

Buildemics has a compelling and differentiated offer: give students a low-risk way to experience a field through real research before committing to a degree. The site supports that promise with student stories, named researchers and universities, a visible ten-week process, age-based programmes, free events, and candid limits around publication and admissions outcomes. The visual system feels considered and human while retaining academic credibility.

The main design opportunity is to turn this strong story into a clearer, more trusted decision journey. The homepage’s “one-to-one with a working researcher” message covers grades 6–12, but the programmes differ materially by age, duration, and format. The site promotes fixed, upfront pricing without showing actual amounts on the reviewed pages. The first-visit event modal can also cover the primary value proposition. In this workspace, the documented product is a public student-researcher directory; it could become a valuable post-programme outcome, but that relationship is not made explicit on the marketing site.

**Senior-design takeaway:** preserve the distinctive promise and evidence-led tone; clarify fit, scope, cost, and next steps before adding more marketing content.

## Product proposition and audience

### Core promise

The homepage positions Buildemics as ten weeks of real research with a working PhD researcher. Its main emotional proposition is that students can discover what a field is actually like before making a four-year university commitment. This is stronger and more specific than generic tutoring, enrichment, or university-admissions messaging.

The value is expressed in practical terms:

- One mentor throughout the programme; individual sessions rather than large cohort calls.
- The student starts with an interest and helps shape the research question.
- A defined programme, scope, and output, including a research paper.
- An opportunity to test genuine interest before choosing a degree path.
- No guarantee of publication or university admission; those outcomes are explicitly not promised.

### Audience map

| Audience | Public entry point | Job to be done |
|---|---|---|
| Parents | Homepage, `/parents`, talk-to-us CTA | Decide whether the programme is safe, worthwhile, affordable, and a fit for their child |
| Students, grades 6–12 | Application flow, community, events, research ideas | Explore a field and understand the work before committing |
| Schools | `/schools` | Offer research-backed exposure sessions within a school schedule |
| Counsellors and consultants | `/counsellors` | Refer students to a defined programme and understand partnership terms |
| Researchers / mentors | Mentor application link from signup | Join the mentor network |

This multi-audience model is a strength, but the homepage’s primary buyer and user are not always the same person. Parents make the purchase decision; students need agency in choosing an interest and mentor. The experience should address both without making the student feel like a passive lead.

## Experience architecture

### Homepage journey

The homepage uses a long-form conversion sequence:

1. **Offer banner and navigation:** applications are open for grades 6–12; links to programme, research, community, events, parent, school, and partner content.
2. **Hero:** “Where curiosity meets rigor,” short explanation, Apply now / Talk to us, and a grade selector.
3. **Credibility:** mentor-university strip and partner logos.
4. **Outcome proof:** founding-cohort stories show a starting interest, a research question, and a concrete project outcome.
5. **Why Buildemics:** one mentor, student-chosen question, early field exploration, and fixed scope.
6. **Mentors:** researcher cards with institution, discipline, and research interests.
7. **Programmes and pricing:** Explorer, Core, and Core and publication.
8. **Objection handling:** parent/student FAQs, founder message, and final CTA.
9. **Footer:** programme, exploration, partner, company, and policy links.

The pacing is intentional: aspiration, proof, process, options, objections, then action. At desktop width the page is approximately 7,400 px tall, with substantial vertical spacing between sections. This works as an editorial landing page, but strong navigation and clear section anchors matter because the user may need to compare details before applying.

### Programme architecture

| Programme | Audience | Publicly stated format and outcome |
|---|---|---|
| **Explorer** | Grades 6–8 | Three projects across three fields, five one-to-one roadmap sessions, monthly Explorer Circles; approximately three months |
| **Core** | Grades 9–12 | Ten weeks and ten one-to-one sessions with a PhD mentor; research paper, mentor letter of recommendation, strengths/weaknesses report |
| **Core and publication** | Grades 9–12 | Core plus two sessions, a dedicated writing/publication coach, writing review, and journal or conference submission support |

The parent page expands the Core experience into five phases: find a question (weeks 1–2), design an approach (weeks 3–4), do the work (weeks 5–7), write it up (weeks 8–9), and share it (week 10). It also states an expected commitment of roughly three to five hours per week, says most projects do not require coding, and describes a mentor rematch if fit is wrong.

The `/research-ideas` page is a strong bridge between curiosity and enrolment. It distinguishes three scoped projects from eight open areas, filters by subject, and shows question, method, grade range, and duration for sample projects. This makes an abstract offer more concrete without forcing students into a fixed catalogue.

### Trust and lower-commitment paths

- Free live events and recordings let families experience the teaching before applying.
- A free Discord community provides a low-friction student entry point.
- School sessions are described as free, sourced, and deliverable in one-hour slots.
- Counsellor partnerships explain referral steps and promise written commission terms.
- The site explicitly avoids publication/admission guarantees, which is an important trust signal for a service that serves minors and families.

These are not side pages; they form a useful acquisition ladder from free exposure to a paid programme. The homepage could make that ladder easier to understand.

## Visual system and product-design methods

The workspace architecture document records the Buildemics brand palette. It aligns with the live site’s rendered appearance: a light, warm-neutral canvas, dark ink text, and confident purple accents.

| Token | Value | Observed design role |
|---|---|---|
| Chalk | `#F1F5F6` | Main page canvas |
| Ink | `#252829` | Primary text and dark surfaces |
| Spark | `#5C1FD0` | Primary CTA and high-emphasis accents |
| Deep | `#2F1AA3` | Deep purple emphasis / dark feature surfaces |
| Lilac | `#BA8CEE` | Highlighted words and secondary accents |
| Lavender | `#F4F2FF` | Soft interactive surfaces and supporting cards |
| White | `#FFFFFF` | Cards, logos, and contrast surfaces |

**Typography:** Inter is used for body and display text. Large, rounded headlines create a contemporary, accessible feel; selective italic emphasis and purple-highlighted words add personality without making the whole page look like a children’s product.

**Visual methods that work well:**

- **Evidence over abstract promises:** student stories lead to a research question and a tangible output.
- **Concrete process:** the ten-week timeline explains what happens, not just what the student might gain.
- **Specific credibility:** mentors, institutions, disciplines, research ideas, partners, and project examples support the claim.
- **Risk reversal through honesty:** fixed scope, no hidden fees, rematching, and no publication guarantee are unusually clear trust cues.
- **Progressive commitment:** free events/community → conversation → application → programme.
- **Age/need segmentation:** three tiers signal different levels of support rather than presenting one generic package.

## Interaction and application review

- On a 390 px viewport, the homepage had no horizontal overflow. The mobile menu opened and exposed the main programme, mentor, research, parent, school, counsellor, community, event, and FAQ links.
- The homepage includes grade 6–12 buttons near the hero. This is a useful personalization cue, but their effect should be unmistakable: selected state, corresponding programme guidance, and a clear next action.
- In a fresh desktop browser session, an “Upcoming live session” dialog appeared over the homepage. It promoted a free robotics event and offered “Register now,” “No thanks,” and a close control. The event is relevant, but the full-screen overlay competed with the primary application journey.
- `/signup` presents a five-step application flow: Student, Interest, Programme, Review, Confirm. Step one asks whether the applicant is a parent or student, plus student name, email, password, and grade. It explains that the information is used to match a mentor.
- In the inspected empty state, clicking **Continue** left the user on step one without a visible inline error or native required-field validation. Add clear field requirements and feedback before the user has to infer what is missing.
- `/schools`, `/counsellors`, and `/parents` use separate inquiry forms, with audience-specific fields rather than one generic lead form. That is a good contextual pattern.
- `/the-arch` describes itself as coming soon, and the Team link points to a generic coming-soon page. That page says policies are still on their way even though the footer already links to privacy and refund policies. Keep “coming soon” visible in navigation, avoid presenting unfinished destinations as complete, and keep status copy in sync with live routes.

## Priority design findings

### P0 — Make programme fit legible before the application

The top banner and hero group grades 6–12 under “one to one with a working researcher,” but Explorer and Core are materially different. Explorer includes multiple projects, roadmap sessions, and monthly circles; Core is a ten-week research-paper programme. A parent should not need to scroll to the pricing section to understand this distinction.

**Recommendation:** give the hero a grade-first path. After selecting a grade, show the recommended tier, what the student does, duration, time commitment, and a tier-specific CTA. Use one concise comparison module near the first proof section and repeat it on `/parents`.

### P0 — Resolve price transparency

The site repeatedly promises “fixed price,” “priced up front,” and “no surprises,” but the reviewed homepage and `/parents` page did not show tier amounts. This creates a gap between the trust promise and the information available before a family contacts the company.

**Recommendation:** show the price or a clear price range and payment options on each tier. If price depends on cohort or region, state the rule and when the exact amount is disclosed. Add what is included/excluded, refund terms, and the publication-tier delta beside the comparison—not only in policy pages or later in the funnel.

### P1 — Protect the first impression from competing prompts

The event modal is relevant to student exploration, but it can obscure the page’s core proposition and primary CTA on first arrival.

**Recommendation:** test a non-modal event banner or a delayed, frequency-capped prompt; do not show it over the hero before visitors understand the programme. Preserve a clear close action and remember dismissal.

### P1 — Improve the first application step

The application flow looks well structured, but the first step asks for credentials before the visitor has completed the interest and programme steps. A five-step indicator helps, yet the empty Continue action provides no visible explanation.

**Recommendation:** disclose required fields, estimated completion time, privacy/guardian expectations, and what happens after applying. Consider collecting low-friction interest and grade before account creation, then ask for credentials when saving or continuing. Ensure validation errors are inline, accessible, and preserve entered values.

### P1 — Connect the programme outcome to the student’s long-term profile

The current site sells the research journey; this workspace’s [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`AEO_LLM_INDEXABILITY.md`](AEO_LLM_INDEXABILITY.md) describe a consent-based public directory of student research profiles, with privacy controls and AI-readable profile formats. These can become complementary stages rather than competing product stories.

**Opportunity:** make a student-controlled profile an optional “after the project” artifact: explore → choose a question → conduct research → document the work → publish a profile only with explicit consent. Show how a paper, skills, and research interests can be presented, who can see them, and how the student or guardian can edit or remove them. Keep participation in the mentorship programme separate from consent to publish.

### P2 — Tighten the promise by audience

- Make it clear that parents are buyers and students are co-deciders; provide a student-facing explanation without payment/college-pressure language.
- Tailor the global “one-to-one with a working researcher” claim to the Explorer and Core formats.
- Keep school/counsellor acquisition separate from family enrolment, as the current dedicated pages already begin to do.
- Put current cohort dates, pricing, mentor availability, and programme status in one source of truth.

## Recommended experience principles

1. **A student’s curiosity is the starting input.** Never require a fully formed research question before showing value.
2. **Families should understand the commitment before applying.** Make time, cost, format, output, and boundaries visible together.
3. **Show the work and the people behind it.** Connect mentor credentials to actual research questions and student outcomes.
4. **Keep student agency and guardian trust in balance.** Treat minors’ data, consent, and publication as explicit parts of the product journey.
5. **Every free touchpoint should lead somewhere helpful.** Events, community, research ideas, and school sessions should each offer a natural next step without forcing an application.

## Suggested success measures

- Hero-to-programme comparison engagement and grade-selector completion.
- Application start, step completion, abandonment, and time-to-complete by parent/student path.
- Qualified application rate and parent-call booking rate by programme and acquisition source.
- Event registration-to-attendance and event-to-application conversion.
- Parent understanding of duration, weekly effort, price, and promised outcomes (short post-page intercept or usability test).
- Student-reported ownership of the research question and confidence about the field after programme completion.
- Opt-in rate and consent withdrawal/edit rate for public student profiles, measured separately from programme enrolment.

## Sources

- [Buildemics homepage](https://www.buildemics.com/)
- [For parents](https://www.buildemics.com/parents)
- [Application flow](https://www.buildemics.com/signup)
- [Research ideas](https://www.buildemics.com/research-ideas)
- [Mentors and programme cards](https://www.buildemics.com/#mentors)
- [For schools](https://www.buildemics.com/schools)
- [For counsellors](https://www.buildemics.com/counsellors)
- [Community](https://www.buildemics.com/community)
- [Events](https://www.buildemics.com/events)
- [The Arch](https://www.buildemics.com/the-arch)
- [Coming-soon page](https://www.buildemics.com/coming-soon)
- [Privacy policy](https://www.buildemics.com/privacy)
- [Workspace product architecture](ARCHITECTURE.md)
- [Workspace public-profile and AI-indexability specification](AEO_LLM_INDEXABILITY.md)

**Limits:** This review reflects public pages and page states observed on the review date. Application, event registration, payment, mentor matching, privacy controls, and backend behavior were not submitted or independently verified.
