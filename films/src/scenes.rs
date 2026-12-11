use crate::picture::{self, Art};
use fframes::{Svgr, svgr};

pub struct Scene<'a> {
    pub code: &'a str,
    pub exhibit: &'a str,
    pub location: &'a str,
    pub chapter: &'a str,
    pub left: &'a str,
    pub right: &'a str,
    pub left_speaks: bool,
    pub t: f32,
    pub pose_time: f32,
    pub elapsed: f32,
    pub action: &'a str,
}

impl Scene<'_> {
    fn cast(
        &self,
        left: (f32, f32, f32),
        right: (f32, f32, f32),
        art: Art,
        clock: f32,
    ) -> Svgr<'static> {
        let a = picture::actor(
            self.left,
            left.0,
            left.1,
            left.2,
            false,
            clock,
            self.left_speaks,
            self.action,
            art,
        );
        let b = picture::actor(
            self.right,
            right.0,
            right.1,
            right.2,
            true,
            clock,
            !self.left_speaks,
            self.action,
            art,
        );
        svgr!(<g>{a}{b}</g>)
    }
    pub fn draw(&self, format: &str) -> Svgr<'static> {
        match format {
            "callin" => self.call(),
            "casefile" => self.casefile(),
            "replay" => self.replay(),
            "dispatch" => self.dispatch(),
            "roundtable" => self.roundtable(),
            "whiteboard" => self.whiteboard(),
            _ => self.desk(),
        }
    }
    fn desk(&self) -> Svgr<'static> {
        let bg = picture::office(self.location, self.exhibit, self.chapter, self.t);
        let shot = if matches!(self.action, "pause" | "check") {
            0.12
        } else {
            0.
        };
        let (l, r) = if self.left_speaks {
            (shot, 0.)
        } else {
            (0., shot)
        };
        let cast = self.cast(
            (213., 156. - l * 70., 1.36 + l),
            (561., 156. - r * 70., 1.36 + r),
            Art::Cel,
            self.pose_time,
        );
        let paper = if self.action == "handoff" {
            let f = (self.elapsed / 2.8).clamp(0., 1.);
            let x = if self.left_speaks {
                296. + 144. * f
            } else {
                443. - 144. * f
            };
            svgr!(<g transform={format!("translate({x},{}) rotate(-8)",292.-(f*std::f32::consts::PI).sin()*15.)}><rect width="42" height="31" rx="2" fill="#f2dfaa" stroke="#344942" stroke-width="2"/><path d="M6 8h28m-28 6h21m-21 6h24" stroke="#7e8771" stroke-width="2"/></g>)
        } else {
            Svgr::empty()
        };
        svgr!(<g>{bg}{cast}{paper}</g>)
    }
    fn call(&self) -> Svgr<'static> {
        let hr = self.code.starts_with("HR-");
        let (room_a, room_b) = if hr {
            ("EMPLOYEE OFFICE", "HR COVERAGE DESK")
        } else {
            ("FIELD OFFICE", "OPERATIONS BOOTH")
        };
        let cast = self.cast(
            (192., 170., 1.55),
            (563., 166., 1.57),
            Art::Cel,
            self.pose_time,
        );
        let meter = |x: i32, active: bool| {
            let level = if active {
                3 + ((self.t * 8.).sin().abs() * 5.) as i32
            } else {
                1
            };
            (0..8).map(|i|svgr!(<rect x={x+i*7} y={347-i} width="4" height={6+i} fill={if i<level{"#d3d986"}else{"#627370"}}/>)).collect::<Vec<_>>()
        };
        let (lm, rm) = (meter(297, self.left_speaks), meter(674, !self.left_speaks));
        svgr!(<g><rect width="768" height="576" fill="#222b34"/>
          <rect x="13" y="116" width="359" height="241" rx="10" fill="#ddb195" stroke="#efd4b2" stroke-width="3"/>
          <rect x="396" y="116" width="359" height="241" rx="10" fill="#769c9c" stroke="#c2d3bd" stroke-width="3"/>
          <rect x="30" y="134" width="128" height="92" fill="#804f4e"/><rect x="36" y="140" width="116" height="80" fill="#d5c0a5"/>
          <path d="M36 145h116m-116 11h116m-116 11h116m-116 11h116m-116 11h116m-116 11h116" stroke="#aa856e" stroke-width="4"/>
          <path d="M83 142v75" stroke="#907764" stroke-width="2"/><rect x="282" y="152" width="55" height="59" fill="#ab795f"/><path d="M288 158h43v47h-43Z" fill="#f5d8a2"/><circle cx="310" cy="178" r="10" fill="#c47867"/>
          <path d="M54 292q-26-29-13-49 21 9 18 33 5-38 21-41 10 27-15 53" fill="#617966"/><path d="M39 283h40l-6 24H45Z" fill="#9e5a4e"/>
          <rect x="407" y="133" width="102" height="98" rx="5" fill="#36565b"/><path d="M414 151h88m-88 21h88m-88 21h88m-88 22h88" stroke="#aac4b3" stroke-width="3"/>
          <circle cx="696" cy="164" r="29" fill="#e9ddba" stroke="#365b60" stroke-width="5"/><path d="M696 143v21l13 7" fill="none" stroke="#37515a" stroke-width="3"/>
          <rect x="648" y="219" width="88" height="58" rx="4" fill="#395963"/><path d="M654 254h12l6-13 6 17 8-24 6 21h32" fill="none" stroke="#a7c99e" stroke-width="2"/>
          {cast}
          <path d="M14 304l357-11v33H14Z" fill="#9a6554"/><path d="M397 300l357 12v14H397Z" fill="#355961"/>
          <path d="M55 296q3-14 26-14t26 13l-10 5-9-8H73l-9 8Z" fill="#534b51"/>
          <path d="M632 307l13-16h49l15 18Z" fill="#bac5a7" stroke="#304e53" stroke-width="2"/><path d="M648 300h36m-30 4h25" stroke="#526c69" stroke-width="2"/>
          <rect x="15" y="324" width="355" height="37" fill="#44383b"/><rect x="398" y="324" width="355" height="37" fill="#243f48"/>
          <text x="27" y="340" font-family="Arial" font-size="14" font-weight="bold" fill="#f7ead6">{self.left.to_uppercase()} "  /  " {room_a}</text>
          <text x="410" y="340" font-family="Arial" font-size="14" font-weight="bold" fill="#eaf1da">{self.right.to_uppercase()} "  /  " {room_b}</text>
          <text x="27" y="355" font-family="Courier" font-size="10" fill="#e4cbbd">"CALLER  A"</text><text x="410" y="355" font-family="Courier" font-size="10" fill="#bfd5c7">"CALLER  B"</text>{lm}{rm}
        </g>)
    }
    fn casefile(&self) -> Svgr<'static> {
        let t = (self.pose_time * 5.).floor() / 5.;
        let portrait = |name: &str, x: f32, tilt: f32, active: bool| {
            let a = picture::actor(
                name,
                70.,
                37.,
                0.70,
                false,
                t,
                active,
                self.action,
                Art::Cutout,
            );
            svgr!(<g transform={format!("translate({x},155) rotate({tilt} 70 77)")}>
              <rect x="4" y="5" width="140" height="159" fill="#62594a" opacity=".42"/>
              <rect width="140" height="159" fill="#f8edcf" stroke="#716958" stroke-width="2"/>
              <rect x="8" y="9" width="124" height="124" fill={if active{"#b1c6aa"}else{"#d0b7ab"}}/>{a}
              <rect x="8" y="132" width="124" height="21" fill="#f8edcf"/><text x="70" y="148" text-anchor="middle" font-family="Courier" font-weight="bold" font-size="13" fill="#434d49">{name.to_uppercase()}</text>
              <path d="M48 -4l46-3 2 10-46 4Z" fill="#d4c48e" opacity=".87"/></g>)
        };
        let a = portrait(self.left, 65., -8., self.left_speaks);
        let b = portrait(self.right, 553., 7., !self.left_speaks);
        let diagram = self.diagram(301., 178., 1.02);
        let slip = (1. - (self.elapsed * 2.0).min(1.)) * 8.;
        svgr!(<g><rect width="768" height="576" fill="#476968"/>
          <path d="M5 132l232-34 16 101-231 36Z" fill="#bc8d62"/><path d="M32 132l47-7 10-14 83-12 9 12 58-8" fill="none" stroke="#e4bc83" stroke-width="8"/>
          <path d="M225 130l259-13 23 236-257 15Z" fill="#d3ad76" stroke="#746b55" stroke-width="2"/>
          <g transform={format!("translate(0,{slip}) rotate(2 380 235)")}><rect x="241" y="133" width="278" height="210" fill="#efe5c7" stroke="#958675" stroke-width="2"/>
          <text x="259" y="157" fill="#735a56" font-family="Courier" font-weight="bold" font-size="14">"CASE FILE / " {self.code.to_owned()}</text>
          <path d="M260 166h240m-240 120h240m-240 11h198m-198 11h222m-222 11h145" stroke="#b3a38d" stroke-width="2"/>{diagram}</g>
          {a}{b}<g transform="translate(554,337) rotate(-12)"><rect width="149" height="8" fill="#ce9657"/><path d="M0 0l-15 4 15 4Z" fill="#e3c39f"/><path d="M-11 3l-6 1 6 1Z" fill="#34454a"/></g>
          <path d="M18 339v13h20m706-14v14h-18" fill="none" stroke="#bdd1ba" stroke-width="2"/></g>)
    }
    fn replay(&self) -> Svgr<'static> {
        let clock = (self.pose_time * 6.).floor() / 6.;
        let cast = self.cast((202., 151., 1.34), (563., 148., 1.36), Art::Print, clock);
        let count = (self.t * 6.).floor() as i32;
        let marker = 45 + (count % 64) * 10;
        svgr!(<g><rect width="768" height="576" fill="#435569"/><rect x="17" y="116" width="734" height="215" fill="#e3b077"/>
          <path d="M18 295L232 117h101L79 328H18Zm257 34l276-212h113L382 328Z" fill="#f1c58b"/>
          <path d="M18 262l731-98m-731 136l731-96" stroke="#bc8b64" stroke-width="2"/>
          <path d="M42 159v-23h26m654 23v-23h-26M43 292v23h23m656-23v23h-24" fill="none" stroke="#536273" stroke-width="3"/>{cast}
          <rect x="17" y="329" width="734" height="31" fill="#303f50"/><path d="M35 345h697" stroke="#99a4a6" stroke-width="2"/>
          <path d={format!("M{marker} 333v22")} stroke="#f5be7b" stroke-width="4"/>
          <rect x="287" y="119" width="193" height="28" fill="#36465a"/>
          <text x="383" y="139" text-anchor="middle" font-family="Courier" font-weight="bold" font-size="14" fill="#f7dba5">{if self.chapter=="Freeze frame"{"HOLD  /  REPLAY"}else{"REPLAY  /  "}} {if self.chapter=="Freeze frame"{String::new()}else{format!("{:03}",count)}}</text></g>)
    }
    fn dispatch(&self) -> Svgr<'static> {
        let grid = (0..20)
            .map(|i| format!("M{} 131v109 ", 36 + i * 35))
            .collect::<String>();
        let phones = self.cast(
            (164., 185., 1.1),
            (596., 172., 1.16),
            Art::Cel,
            self.pose_time,
        );
        let leds=(0..9).map(|i|svgr!(<rect x={431+i*22} y="308" width="15" height="6" fill={if i<4{"#e9bb76"}else{"#91c7a7"}}/>)).collect::<Vec<_>>();
        svgr!(<g><rect width="768" height="576" fill="#283b49"/><rect x="24" y="120" width="720" height="131" rx="6" fill="#142e3a" stroke="#7a9a9b" stroke-width="4"/>
          <path d={grid} stroke="#365461" stroke-width="1"/><path d="M36 161h696m-696 32h696m-696 32h696" stroke="#365461" stroke-width="1"/>
          <path d="M46 207h113l19-20h63l35 18 48-41h94l27 28h79l25-19h142" stroke="#9ed2b0" stroke-width="4" fill="none"/>
          <circle cx="410" cy="164" r="6" fill="#f4ba76"/><text x="52" y="145" fill="#d9e2c7" font-family="Courier" font-weight="bold" font-size="14">"OPERATIONS CONTROL  /  SHIFT LOG"</text>
          <text x="714" y="235" text-anchor="end" fill="#b8cfbd" font-family="Courier" font-size="14">{self.code.to_owned()}</text>
          {phones}<path d="M14 318l178-36 174 29-64 49H16Z" fill="#526f78" stroke="#263a48" stroke-width="4"/>
          <path d="M393 310l166-29 191 35v44H454Z" fill="#607f81" stroke="#263a48" stroke-width="4"/>
          <path d="M53 318l63-12 35 8-65 14Z" fill="#b0c6b8"/>{leds}<rect x="270" y="317" width="229" height="29" rx="4" fill="#1e333f"/>
          <text x="383" y="337" text-anchor="middle" fill="#e8d69d" font-family="Courier" font-size="13">{self.exhibit.to_owned()}</text></g>)
    }
    fn roundtable(&self) -> Svgr<'static> {
        let cast = self.cast(
            (184., 148., 1.28),
            (576., 148., 1.28),
            Art::Cel,
            self.pose_time,
        );
        let note_x = if self.left_speaks { 299. } else { 425. };
        svgr!(<g><rect width="768" height="576" fill="#c9b6a2"/><path d="M0 119h768v86H0Z" fill="#ddc8ad"/>
          <rect x="265" y="124" width="239" height="104" fill="#967d70"/><rect x="272" y="131" width="225" height="90" fill="#a5b8ab"/>
          <circle cx="436" cy="156" r="14" fill="#e4bf86"/><path d="M274 215l53-48 35 27 41-37 91 58Z" fill="#738f83"/>
          <path d="M34 140v119m10-119v119m10-119v119m658-119v119m10-119v119m10-119v119" stroke="#b59680" stroke-width="3"/>
          {cast}<ellipse cx="385" cy="329" rx="310" ry="44" fill="#856659" stroke="#564a48" stroke-width="4"/><ellipse cx="385" cy="315" rx="310" ry="40" fill="#c89a72" stroke="#735b50" stroke-width="3"/>
          <path d="M168 316l43-6 21 8-43 8Zm357 1l45 7 18-7-45-8Z" fill="#f2dfba"/>
          <ellipse cx="385" cy="313" rx="23" ry="8" fill="#9a775f"/><path d="M371 310h28l-4 15h-19Z" fill="#708c79"/><path d="M384 311q-24-18-15-29 15 7 15 23 3-28 15-28 7 15-15 34Z" fill="#527665"/>
          <rect x={note_x} y="318" width="29" height="8" fill="#ead3a5"/></g>)
    }
    fn whiteboard(&self) -> Svgr<'static> {
        let diagram = self.diagram(323., 165., 1.34);
        let cast = self.cast(
            (121., 170., 1.3),
            (662., 183., 1.16),
            Art::Cel,
            self.pose_time,
        );
        svgr!(<g><rect width="768" height="576" fill="#9aada7"/><rect y="277" width="768" height="89" fill="#78928f"/>
          <path d="M226 331l16-174m285 173l-12-176" stroke="#435e61" stroke-width="8"/>
          <circle cx="225" cy="337" r="8" fill="#35494e"/><circle cx="528" cy="337" r="8" fill="#35494e"/>
          <rect x="189" y="124" width="390" height="172" rx="7" fill="#e4e9d8" stroke="#516768" stroke-width="7"/>
          <text x="208" y="151" fill="#405e5b" font-family="Courier" font-size="14" font-weight="bold">{self.code.to_owned()} " / BOARD NOTES"</text>
          <path d="M206 159h355" stroke="#c4cec3" stroke-width="2"/>{diagram}
          <path d="M265 292h241" stroke="#6a8282" stroke-width="7"/><path d="M299 287h24m16 0h23" stroke="#a77362" stroke-width="5"/>{cast}</g>)
    }
    fn diagram(&self, x: f32, y: f32, k: f32) -> Svgr<'static> {
        let ink = "#506f6b";
        let red = "#b47a61";
        let drawing = if self.code.starts_with("HR-") {
            svgr!(<g><path d="M0 20h140v71H0Z" fill="#dfc99d" stroke={ink} stroke-width="3"/><path d="M1 21l69 45 69-45m-137 68l45-43m89 42l-43-42" fill="none" stroke={ink} stroke-width="2.5"/><circle cx="70" cy="64" r="10" fill={red}/></g>)
        } else if self.code.starts_with("GOV-01") {
            svgr!(<g fill="none" stroke={ink} stroke-width="4"><path d="M4 88a64 64 0 0 1 128 0M68 27v9M22 52l7 5m85-6l-8 6"/><path d="M68 87l39-40" stroke={red}/><circle cx="68" cy="86" r="6" fill={red}/></g>)
        } else if self.code.starts_with("GOV-06") || self.code.starts_with("GOV-03") {
            svgr!(<g stroke={ink} stroke-width="3"><path d="M69 28v19H20v18m49-18h47v18" fill="none"/><rect x="42" y="9" width="54" height="23" rx="4" fill="#bacaac"/><rect x="0" y="65" width="44" height="23" rx="4" fill="#dbbe98"/><rect x="94" y="65" width="44" height="23" rx="4" fill="#dbbe98"/></g>)
        } else {
            svgr!(<g stroke={ink} stroke-width="3"><path d="M9 53h121m-13-10 14 10-14 10" fill="none"/><circle cx="23" cy="53" r="9" fill="#b8cba7"/><circle cx="68" cy="53" r="9" fill="#b8cba7"/><circle cx="109" cy="53" r="9" fill={red}/><path d="M22 29v10m46 28v11m41-50v10" fill="none"/></g>)
        };
        svgr!(<g transform={format!("translate({x},{y}) scale({k})")}>{drawing}</g>)
    }
}
