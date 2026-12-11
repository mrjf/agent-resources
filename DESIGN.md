---
name: "AgentDay"
description: "A blue and white people-operations workspace with an illustrated office and a full-screen training room."
colors:
  accent: "#2458bd"
  action: "#2758b1"
  selected: "#e9f0ff"
  banner: "#e2ebfc"
  canvas: "#f5f7fb"
  paper: "#ffffff"
  ink: "#172b45"
  muted: "#526477"
  line: "#d9e1eb"
  focus: "#3773d7"
  header: "#172e50"
  monitor: "#132030"
  marked: "#eef4ff"
  lavender: "#eae4f0"
  peach: "#f7e5d9"
  mint: "#e1eddf"
  wheat: "#f4ecd1"
  new: "#e8edf6"
  review: "#fbefd4"
  resolved: "#e6f0df"
typography:
  display:
    fontFamily: "Manrope, \"DM Sans\", sans-serif"
    fontSize: "clamp(26px, 2.65vw, 42px)"
    fontWeight: 740
    lineHeight: 1.09
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Manrope, \"DM Sans\", sans-serif"
    fontSize: "clamp(29px, 2.65vw, 40px)"
    fontWeight: 750
    lineHeight: 1.22
    letterSpacing: "-0.042em"
  title:
    fontFamily: "Manrope, \"DM Sans\", sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.035em"
  body:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "\"DM Sans\", sans-serif"
    fontSize: "10px"
    fontWeight: 650
    letterSpacing: "0.06em"
  metric:
    fontFamily: "Manrope, sans-serif"
    fontSize: "30px"
    fontWeight: 760
    lineHeight: 1.18
    letterSpacing: "-0.04em"
  question:
    fontFamily: "Manrope, sans-serif"
    fontSize: "clamp(19px, 1.65vw, 27px)"
    fontWeight: 740
    lineHeight: 1.28
    letterSpacing: "-0.035em"
rounded:
  status: "5px"
  control: "6px"
  icon: "7px"
  choice: "8px"
  course: "9px"
  monitor: "10px"
  panel: "11px"
  exercise: "12px"
  banner: "13px"
spacing:
  compact: "6px"
  control: "8px"
  grid: "12px"
  columns: "16px"
  panel: "20px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "9px 13px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "9px 13px"
  button-text:
    textColor: "{colors.accent}"
    padding: "4px"
    rounded: "{rounded.control}"
  button-icon:
    rounded: "{rounded.control}"
    padding: "6px"
  case-filter:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "9px 10px 9px 34px"
  nav-item-selected:
    backgroundColor: "{colors.selected}"
    textColor: "#214fa3"
    rounded: "{rounded.choice}"
    padding: "10px 13px"
  case-status-new:
    backgroundColor: "{colors.new}"
    textColor: "#4e6490"
    rounded: "{rounded.status}"
    padding: "4px 7px"
  button-banner:
    backgroundColor: "{colors.paper}"
    textColor: "#1e4a91"
    padding: "7px 12px"
    rounded: "{rounded.control}"
  course-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.course}"
  response-row:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.choice}"
    padding: "12px"
  response-row-selected:
    backgroundColor: "{colors.marked}"
    rounded: "{rounded.choice}"
  exercise-panel:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.exercise}"
    padding: "clamp(16px, 1.8vw, 30px)"
  lesson-monitor:
    backgroundColor: "{colors.monitor}"
    rounded: "{rounded.monitor}"
---

# Design System: AgentDay

## Overview

**Creative North Star: "The illustrated office"**

A glass-walled office atrium fills the right side of the overview banner. Two robots share a table beneath an open staircase. Blue linework, ivory walls and small orange details give the office a recognizable setting. Employee avatars retain their square pixels.

The dashboard puts the next decision beside the records it concerns. The lesson player does the same with a case film and its checkpoint, giving both enough room to remain visible.

**Key characteristics**

- White navigation and panels on a cool gray-blue canvas
- Solid blue primary actions and pale blue selection
- An illustrated atrium on the overview and film stills in the training catalog

## Colors

Cobalt identifies primary actions, links and focus. White is the working surface for navigation, case lists and questions. Pale blue marks the active destination and selected answers. The lesson title bar is navy, while its film monitor uses a darker blue-black so letterboxing blends into the frame.

The metric icons use lavender for cases, peach for violations, mint for agents and wheat for training. Case badges use blue for New, amber for In review and green for Resolved. Green also accompanies an online connection, a completed step or a correct answer.

**The Status Label Rule.** Pair case status and priority indicators with written labels.

## Typography

Manrope carries headings, the wordmark and tabular metric counts. DM Sans carries case details, instructions, button labels and transcripts. Use the banner display size for the first-review count and statement, the question size for the decision the learner must make, and compact uppercase labels for table columns. In a transcript, each speaker’s name sits above their words. Manual paragraphs have an 85ch maximum measure and transcripts an 80ch maximum.

## Layout

The desktop desk has a 220px white rail, a 58px breadcrumb and search bar, and a content area shared by the banner, four-cell metric strip and case list. The Review desk occupies a smaller adjacent column. It drops below the case list at 1000px, the rail becomes a drawer at 820px, and the metrics form a two-by-two grid at 600px. On phones, retain subject and status in the case list, with elevated priority beside the category.

Lessons open in a full-viewport dialog. A navy title bar and a white three-step progress ribbon sit above two independently scrollable panes. The film or transcript occupies the wider left pane (1.6fr). The checkpoint and handbook reference occupy the right pane (1fr, 340px minimum).

At 780px and below, the film stays pinned above the independently scrolling checkpoint. Its height is clamped between 130px and 340px at 32dvh. The numbered progress markers remain in view. Short landscape windows at least 580px wide and at most 540px high use equal side-by-side panes.

## Elevation & Depth

Thin blue-gray borders divide surfaces and metric cells. Standard dialogs cast a soft shadow over a navy scrim. The selected Video or Transcript control uses a small shadow. Primary actions darken on hover and press inward slightly. The interface honors reduced motion.

## Shapes

Use rounded rectangles for controls, answer rows and course cards. The metric strip has one rounded outline around all four cells. The full-screen lesson has square outer corners, a round close button and circular progress markers. Its monitor loses its desktop rounding on narrow portrait screens.

## Components

- **Workspace actions.** The filled page action opens “New case” or, in an empty office, “Connect an agent.” The white button on the illustrated banner opens the filtered new cases or the full inbox when all have a first review. Search is available through its labeled button or Command/Ctrl+K.
- **Case work.** The active rail link uses a pale blue background. Rows keep the category icon, subject and case identifier together. The Review desk links to compaction leave, the employee manual and training with a short line of current status.
- **Course catalog.** Use a three-column grid of white cards, changing to two columns at 1000px. Put an illustrated film still above the identifier, topic and title. Each ready lesson uses a frame from its own film. Show the clapperboard when the still is unavailable. The trailing action reflects progress or media availability.
- **Film and transcript.** Reserve a separate strip under the picture for play, seeking, speed, mute and supported full-screen playback. Dialogue stays readable while paused. The Video and Transcript buttons expose their pressed state. Make the transcript keyboard-scrollable and use it when the film is unavailable. Switching views or choosing an answer pauses playback.
- **Checkpoints.** Show the first decision, follow-up and debrief in order. Use labeled native radios for a single response and checkboxes for multiple responses. For classification, each action has a labeled group with “Follows policy” and “Needs correction” pressed-state buttons. For sequencing, the learner selects four steps in order. Each selection shows its position, the running count is announced, and “Start over” clears the sequence.
- **Feedback and focus.** “Check answer” stays disabled until a response is ready. Written feedback is announced in a polite live region. A correct response replaces the submit action with “Continue to the follow-up” or “Watch the debrief.” The debrief offers “Back to training” and “Replay lesson.” Keep the blue offset focus outline on interactive controls.

## Do's and Don'ts

- Do keep the first-review count and its action legible as the atrium crops on phones.
- Do preserve keyboard operation for each answer format and announce feedback in words.
- Don't require dragging to place steps in a sequence.
- Don't let a long checkpoint push the film out of the mobile viewport.
