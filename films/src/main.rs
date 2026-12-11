mod picture;
mod scenes;
use fframes::{
    AudioMap, AudioTimestamp, AudioTrack, Duration, EncoderOptions, FFramesContext, Frame,
    MediaDirectory, RenderOptions, Svgr, Video, svgr,
};
use serde::Deserialize;
use std::{fs, path::PathBuf};
#[derive(Deserialize, Debug)]
struct Card {
    chapter: String,
    speaker: String,
    partner: String,
    action: String,
    lines: Vec<String>,
    audio: Option<String>,
    start: f32,
    end: f32,
    beat_start: f32,
}
#[derive(Deserialize, Debug)]
struct Film {
    code: String,
    partner: String,
    format: String,
    location: String,
    exhibit: String,
    assignment: String,
    owner: String,
    channel: String,
    previous_office_card: Option<Card>,
    cards: Vec<Card>,
}
impl Card {
    fn speaker_left(&self) -> bool {
        self.speaker == "Pip"
            || self.speaker == "Dot"
            || (self.speaker == "Mira" && self.partner == "Atlas")
    }
}
impl Film {
    // Narration holds one workplace exposure across caption pages and adjacent host lines.
    // At the start of a tape, cue the first workplace frame. At a cut back, hold the last one.
    fn office_exposure(&self, index: usize, t: f32) -> (&Card, f32) {
        let current = &self.cards[index];
        if current.speaker != "Dot" {
            return (current, t);
        }
        let fps = Self::FPS as f32;
        if let Some(last) = self.cards[..index]
            .iter()
            .rev()
            .find(|c| c.speaker != "Dot")
            .or(self.previous_office_card.as_ref())
        {
            return (last, ((last.end * fps).ceil() - 1.).max(0.) / fps);
        }
        if let Some(next) = self.cards[index + 1..].iter().find(|c| c.speaker != "Dot") {
            return (next, (next.start * fps).ceil() / fps);
        }
        (&self.cards[0], 0.)
    }
    fn speaker_on_left(&self, c: &Card) -> bool {
        if self.format == "callin" && (c.speaker == self.owner || c.speaker == self.partner) {
            c.speaker == self.owner
        } else {
            c.speaker_left()
        }
    }
    fn draw_office(&self, c: &Card, t: f32) -> Svgr<'static> {
        let elapsed = (t - c.beat_start).max(0.);
        let pose_time = if c.chapter == "Freeze frame" && elapsed < 0.85 {
            c.beat_start
        } else {
            t
        };
        let left_speaks = self.speaker_on_left(c);
        let (left, right) = if c.speaker == "Dot" {
            (&self.owner, &self.partner)
        } else if left_speaks {
            (&c.speaker, &c.partner)
        } else {
            (&c.partner, &c.speaker)
        };
        scenes::Scene {
            code: &self.code,
            exhibit: &self.exhibit,
            location: &self.location,
            chapter: &c.chapter,
            left,
            right,
            left_speaks,
            t,
            pose_time,
            elapsed,
            action: &c.action,
        }
        .draw(&self.format)
    }
}
impl Video for Film {
    const WIDTH: usize = 768;
    const HEIGHT: usize = 576;
    const FPS: usize = 12;
    fn duration(&self) -> Duration<'_> {
        Duration::Seconds(self.cards.last().unwrap().end + 0.5)
    }
    fn audio(&self) -> AudioMap<'_> {
        self.cards
            .iter()
            .filter_map(|c| {
                c.audio.as_ref().map(|a| {
                    AudioTrack::new(a, AudioTimestamp::Second(c.start)..AudioTimestamp::Eof).voice()
                })
            })
            .collect()
    }
    fn render_frame(&self, frame: Frame, ctx: &FFramesContext) -> Svgr<'_> {
        let t = frame.seconds();
        let index = self
            .cards
            .iter()
            .position(|c| t < c.end)
            .unwrap_or(self.cards.len() - 1);
        let c = &self.cards[index];
        let dt = (t - c.beat_start).max(0.);
        let host = c.speaker == "Dot";
        let speaker_left = self.speaker_on_left(c);
        let speaker_color = if host { "#fff3ce" } else { "#263640" };
        let utterance=c.lines.iter().enumerate().map(|(i,line)|svgr!(<text x="59" y={453+i*32} fill={speaker_color} font-family="Arial" font-size="23" font-weight="bold">{line.as_str()}</text>)).collect::<Vec<_>>();
        let (office_card, office_time) = self.office_exposure(index, t);
        let tail = if speaker_left {
            "M148 401l50-33 10 34Z"
        } else {
            "M556 401l9-34 48 34Z"
        };
        let chapter = format!("{}  /  {}", self.code, c.chapter.to_uppercase());
        let speaker = if host {
            "DOT MATRIX  /  HEAD OF HR".to_owned()
        } else {
            c.speaker.to_uppercase() + "  /  EMPLOYEE"
        };
        let previous = self
            .cards
            .iter()
            .rev()
            .find(|p| p.start < c.beat_start && p.beat_start < c.beat_start);
        let crossing = previous.is_some_and(|p| (p.speaker == "Dot") != host) && dt < 0.76;
        let stage = if host || crossing {
            let progress = (dt / 0.76).clamp(0., 1.);
            let z = if crossing {
                if host { 1. - progress } else { progress }
            } else {
                0.
            };
            let eased = z * z * (3. - 2. * z);
            let scale = 1. + (1. / 0.34 - 1.) * eased;
            let (dx, dy) = (-424. / 0.34 * eased, -123. / 0.34 * eased);
            let set = picture::studio(&self.format, t, c.speaker == "Dot", &c.action);
            let inset = self.draw_office(office_card, office_time);
            svgr!(<g transform={format!("translate({dx},{dy}) scale({scale})")}>{set}
              <g clip-path="url(#tube)"><g transform="translate(424,123) scale(.34)">{inset}</g><g opacity={1.-eased}>{picture::crt_glass()}</g></g>
              <rect x="424" y="123" width="261" height="124" rx="8" fill="none" stroke="#172432" stroke-width="4"/></g>)
        } else {
            self.draw_office(office_card, office_time)
        };
        let speaker_tail = if host {
            Svgr::empty()
        } else {
            svgr!(<path d={tail} fill="#f6ecd5" stroke="#24373c" stroke-width="3"/>)
        };
        let plate = if host { "#363044" } else { "#f6ecd5" };
        let base = if host { "#211e30" } else { "#5c7777" };
        svgr!(<svg xmlns="http://www.w3.org/2000/svg" width={ctx.current_video_size.width} height={ctx.current_video_size.height} viewBox="0 0 768 576">
          <defs><clipPath id="tube"><rect x="424" y="123" width="261" height="124" rx="8"/></clipPath></defs>{stage}<rect y="0" width="768" height="62" fill={if host{"#251f32"}else{"#263f45"}}/>
          <text x="385" y="37" text-anchor="middle" font-family="Courier" font-size="15" font-weight="bold" letter-spacing="1" fill="#d5dbc9">{chapter}</text>
          <rect y="366" width="768" height="210" fill={base}/>
          {speaker_tail}
          <rect x="34" y="392" width="700" height="151" rx={if host{"4"}else{"16"}} fill={plate} stroke={if host{"#d7a572"}else{"#24373c"}} stroke-width="3"/>
          <text x="58" y="419" font-family="Courier" font-size="13" font-weight="bold" fill={if host{"#f0c89a"}else{"#506955"}}>{speaker}</text>{utterance}
          <text x="37" y="561" fill="#eff0da" font-family="Courier" font-size="11">"AGENTDAY LEARNING  •  WORKPLACE PRACTICE SERIES"</text>
          <text x="730" y="561" text-anchor="end" fill="#e2e5d0" font-family="Courier" font-size="11">"VHS  /  4:3"</text>
          {if !host && !crossing {svgr!(<g><rect x="20" y="65" width="728" height="45" rx="4" fill="#e8e5c9" stroke="#334c4b" stroke-width="2"/>
          <text x="33" y="82" font-family="Courier" font-size="13" fill="#324e48" font-weight="bold">"WORK ORDER / " {self.owner.to_uppercase()} " / " {self.channel.to_uppercase()}</text>
          <text x="33" y="101" font-family="Arial" font-size="15" fill="#233a3b" font-weight="bold">{self.assignment.as_str()}</text></g>)}else{Svgr::empty()}}
          {picture::tape(t)}
        </svg>)
    }
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = std::env::args().collect();
    let root = PathBuf::from(&args[1]);
    let film: Film = serde_json::from_str(&fs::read_to_string(root.join("film.json"))?)?;
    let dir = MediaDirectory::read_folder(root.join("audio"))?;
    let media = dir.process_media_source()?;
    fframes::render(
        &args[2],
        &film,
        fframes::cpu::CpuRenderingBackend::default(),
        &RenderOptions {
            media: Some(&media),
            load_system_fonts: true,
            tmp_files_directory: Some(&root),
            video_encoder_options: EncoderOptions {
                preferred_encoder: Some("libx264"),
                codec_params: Some(&[("preset", "veryfast"), ("crf", "24")]),
                ..Default::default()
            },
            ..Default::default()
        },
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn card(speaker: &str, start: f32, end: f32) -> Card {
        Card {
            chapter: "Decision".into(),
            speaker: speaker.into(),
            partner: if speaker == "Mira" { "Atlas" } else { "Mira" }.into(),
            action: "point".into(),
            lines: vec![],
            audio: None,
            start,
            end,
            beat_start: start,
        }
    }
    #[test]
    fn narration_holds_the_exact_workplace_exposure_across_pages_and_reels() {
        let mut film = Film {
            code: "HR-01.08".into(),
            partner: "Mira".into(),
            format: "callin".into(),
            location: "".into(),
            exhibit: "".into(),
            assignment: "".into(),
            owner: "Atlas".into(),
            channel: "".into(),
            previous_office_card: None,
            cards: vec![
                card("Dot", 0., 1.),
                card("Dot", 1., 2.01),
                card("Atlas", 2.01, 3.02),
                card("Dot", 3.02, 4.),
                card("Dot", 4., 5.5),
                card("Mira", 5.5, 7.),
            ],
        };
        assert_eq!(film.office_exposure(0, 0.).1, 25. / 12.);
        assert_eq!(film.office_exposure(1, 1.8).1, 25. / 12.);
        assert_eq!(film.office_exposure(2, 2.4).1, 2.4);
        for index in [3, 4] {
            let (frame, t) = film.office_exposure(index, 4.1);
            assert_eq!(frame.speaker, "Atlas");
            assert_eq!(t, 3.);
        }
        assert!(film.speaker_on_left(&film.cards[2]));
        assert!(!film.speaker_on_left(&film.cards[5]));
        film.previous_office_card = film.cards.pop();
        film.cards = vec![card("Dot", 0., 2.), card("Dot", 2., 3.)];
        let (last, t) = film.office_exposure(1, 2.5);
        assert_eq!(last.speaker, "Mira");
        assert_eq!(t, 83. / 12.);
    }
}
