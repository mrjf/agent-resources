use fframes::{Svgr, svgr};

#[derive(Clone, Copy)]
pub enum Art {
    Cel,
    Print,
    Cutout,
}

const INK: &str = "#253b43";

/// Three employee silhouettes and their HR presenter are drawn in local character coordinates.
pub fn actor(
    name: &str,
    x: f32,
    y: f32,
    k: f32,
    mirror: bool,
    t: f32,
    speaking: bool,
    pose: &str,
    art: Art,
) -> Svgr<'static> {
    let (shell, light, suit, trim) = match name {
        "Pip" => ("#cf805b", "#f7b686", "#568986", "#dce6b9"),
        "Atlas" => ("#698ea9", "#accee0", "#67719a", "#f3b476"),
        "Mira" => ("#a982a8", "#e3bcce", "#a05969", "#ede0ae"),
        _ => ("#b8ac71", "#eee0a0", "#49745e", "#ec9c62"),
    };
    let (shell, light, suit, trim) = match art {
        Art::Cel => (shell, light, suit, trim),
        Art::Print => ("#efa468", "#fff1cf", "#6a7580", "#ffd99a"),
        Art::Cutout => match name {
            "Pip" => ("#c98966", "#f4cca1", "#68938a", "#eedaa1"),
            "Atlas" => ("#8397a4", "#d8e3d1", "#798096", "#e6b075"),
            _ => ("#b48c9a", "#edcfc0", "#ab716e", "#e9cf96"),
        },
    };
    let phase = if mirror { 1.6 } else { 0.0 };
    let personality = match name {
        "Pip" => 3.3,
        "Atlas" => 1.8,
        "Mira" => 2.2,
        _ => 1.5,
    };
    let thinking = speaking && pose == "pause";
    let glance = if thinking { (t * 2.1).sin() * 3.8 } else { 0. };
    let tilt = if thinking { (t * 1.7).sin() * 2.7 } else { 0. };
    let bob = (t * personality + phase).sin() * (if speaking { 2.8 } else { 0.85 });
    let blink = if (t + phase) % 4.3 > 4.12 { 1.8 } else { 9.0 };
    let mouth = if speaking {
        3.0 + ((t * 11.).sin() * 0.65 + (t * 17.).sin() * 0.35).abs() * 9.0
    } else {
        2.4
    };
    let arm = if speaking {
        match pose {
            "point" => (59., 61.),
            "handoff" => (67., 75.),
            "type" => (51., 101. + (t * 9.).sin() * 3.),
            "file" => (56., 71.),
            "check" => (48., 62.),
            "pause" => (46., 48.),
            _ => (46., 91.),
        }
    } else {
        (39., 101.)
    };
    let accent = match name {
        "Pip" => {
            svgr!(<g stroke={INK} stroke-width="3" fill={light}><path d="M-16 11 Q-41 -9 -22 -12 Q-7 -13 -7 8Z"/><path d="M-8 8 Q-2 -16 12 -11 Q17 -1 3 10Z"/></g>)
        }
        "Atlas" => {
            svgr!(<g stroke={INK} stroke-width="3"><path d="M-42 28 Q-37 -2 0 -1 Q39 0 44 28" fill="none" stroke-width="7"/><rect x="-50" y="25" width="13" height="28" rx="6" fill={suit}/><rect x="36" y="25" width="13" height="28" rx="6" fill={suit}/></g>)
        }
        "Mira" => {
            svgr!(<g stroke={INK} stroke-width="3"><path d="M-37 25 Q-42 -2 -11 1 Q5 -13 18 1 Q33 0 34 14 Q16 9 8 21 Q8 11 -2 12 Q-17 26 -37 25Z" fill="#68536d"/><circle cx="-38" cy="54" r="6" fill="#efb768"/></g>)
        }
        _ => {
            svgr!(<g stroke={INK} stroke-width="3"><path d="M-3 12 L-3 -5"/><circle cx="-3" cy="-10" r="6" fill={trim}/><rect x="-32" y="24" width="29" height="20" rx="6" fill="none"/><rect x="5" y="24" width="28" height="20" rx="6" fill="none"/><path d="M-3 30h8"/></g>)
        }
    };
    let head = match name {
        "Pip" => "M-40 25Q-39 7 -18 7H22Q39 7 41 26L39 55Q38 68 20 70H-21Q-38 69 -40 55Z",
        "Mira" => "M-37 24Q-25 2 1 4Q29 4 39 28L33 54Q25 74 0 73Q-27 72 -34 55Z",
        "Atlas" => "M-43 12Q-43 6 -35 6H33Q41 6 43 14L43 58Q42 68 33 69H-33Q-43 68 -43 57Z",
        _ => "M-39 21Q-39 6 -22 6H26Q40 6 40 22L38 57Q37 67 24 68H-25Q-40 68 -40 55Z",
    };
    let prop = if speaking && ["handoff", "file", "check"].contains(&pose) {
        svgr!(<g transform={format!("translate({},{}) rotate(-10)",arm.0-3.,arm.1-17.)}><rect width="24" height="31" rx="2" fill="#f3e4bd" stroke={INK} stroke-width="2.4"/><rect x="6" y="-2" width="12" height="5" rx="2" fill="#b9845c"/><path d="M4 11h15m-15 5h12m-12 5h14" stroke="#687870" stroke-width="2"/></g>)
    } else {
        Svgr::empty()
    };
    svgr!(<g transform={format!("translate({x},{y}) scale({},{k})",if mirror{-k}else{k})}>
      <ellipse cx="1" cy="142" rx="43" ry="7" fill="#546d63" opacity=".26"/>
      <path d="M-18 114L-19 135M18 114L20 134" stroke={INK} stroke-width="13" stroke-linecap="round"/>
      <path d="M-30 137Q-31 130 -20 128L-12 131V139H-30ZM13 137V131L21 128Q36 128 35 138Z" fill={INK}/>
      <g transform={format!("translate(0,{bob}) rotate({tilt},0,76)")}>
        <path d="M-18 69Q-38 72 -37 96L-30 119Q-4 126 29 117L35 92Q34 73 17 69Z" fill={suit} stroke={INK} stroke-width="3.5"/>
        <path d="M-15 72L-4 84L2 76L9 84L21 70" fill={light} stroke={INK} stroke-width="2"/>
        <path d="M0 81L5 81L8 102L2 107L-3 102Z" fill={trim}/>
        <rect x="-25" y="94" width="13" height="9" rx="1.5" fill="#efe6c6" stroke={INK} stroke-width="1.5"/>
        <path d="M-28 81Q-45 85 -40 105L-33 110" fill="none" stroke={INK} stroke-width="12" stroke-linecap="round"/>
        <path d="M-28 81Q-45 85 -40 105L-33 110" fill="none" stroke={suit} stroke-width="8" stroke-linecap="round"/>
        <path d={format!("M27 83Q37 98 {} {}",arm.0,arm.1)} fill="none" stroke={INK} stroke-width="13" stroke-linecap="round"/>
        <path d={format!("M27 83Q37 98 {} {}",arm.0,arm.1)} fill="none" stroke={suit} stroke-width="9" stroke-linecap="round"/>
        <circle cx={arm.0} cy={arm.1} r="6" fill={light} stroke={INK} stroke-width="2.3"/>{prop}
        <path d={head} fill={shell} stroke={INK} stroke-width="3.8"/>
        <path d="M-29 20Q-29 15 -18 15H22Q32 15 32 24L31 50Q30 59 17 60H-17Q-28 60 -29 50Z" fill={light} stroke={INK} stroke-width="2.4"/>
        <ellipse cx={-14.0+glance} cy="34" rx="4.6" ry={blink/2.} fill={INK}/><ellipse cx={19.0+glance} cy="34" rx="4.6" ry={blink/2.} fill={INK}/>
        <path d="M-22 26l12 -2m22 1l13 2" fill="none" stroke={INK} stroke-width="2.6" stroke-linecap="round"/>
        <rect x="-6" y="46" width="19" height={mouth} rx="3" fill={INK}/>{accent}
      </g></g>)
}

/// Sets remain visible across reverse shots so a viewer can follow the exchange spatially.
pub fn office(location: &str, exhibit: &str, chapter: &str, t: f32) -> Svgr<'static> {
    let (wall, panel) = match location {
        "Release desk" => ("#c4d7ce", "#84a9a5"),
        "Records office" => ("#dfc6a4", "#a99378"),
        "Review room" => ("#e2c2b1", "#bb9589"),
        _ => ("#c4cdd7", "#94a2b7"),
    };
    let set = match location {
        "Release desk" => svgr!(<g stroke={INK} stroke-width="3">
        <rect x="461" y="94" width="216" height="124" rx="9" fill="#668a83"/><rect x="471" y="104" width="196" height="97" rx="5" fill="#234a48"/>
        <path d="M487 170h21l10-20 11 31 17-50 15 22h21l9-19 13 27h42" fill="none" stroke="#bee2a9" stroke-width="4"/>
        <circle cx="650" cy="210" r="3" fill="#edbe79"/><path d="M44 108h162v104H44Z" fill="#abbbb4"/><rect x="54" y="118" width="142" height="80" fill="#eae1bd"/>
        <path d="M64 137h83m-83 16h114m-114 16h94" stroke={panel}/></g>),
        "Records office" => {
            svgr!(<g stroke={INK} stroke-width="3"><rect x="28" y="97" width="181" height="163" fill="#a99378"/>
        <path d="M32 150h172M32 205h172" stroke-width="6"/><path d="M43 144v-34h19v34m7 0v-41h20v41m14 0v-32h19v32m20 0l-9-35 17-5 10 40" fill="#799a88"/><path d="M45 198v-37h25v37m10 0v-33h25v33m17 0v-36h31v36" fill="#bf8270"/>
        <rect x="495" y="96" width="183" height="164" rx="4" fill="#93a698"/><path d="M496 151h181m-181 54h181" stroke-width="3"/><path d="M566 122h37m-37 55h37m-37 51h37" stroke-width="5" stroke-linecap="round"/></g>)
        }
        "Review room" => {
            svgr!(<g stroke={INK} stroke-width="3"><rect x="58" y="98" width="136" height="100" fill="#8ca99c"/><rect x="67" y="107" width="118" height="80" fill="#e8c998"/><circle cx="153" cy="128" r="12" fill="#d9936d" stroke="none"/><path d="M70 183l35-44 19 20 18-11 40 35Z" fill="#829989" stroke="none"/><rect x="538" y="104" width="106" height="74" fill="#8a7770"/><rect x="545" y="111" width="92" height="60" fill="#f2e4c7"/><path d="M558 125h63m-63 9h51m-51 9h62" stroke="#a79a80" stroke-width="2"/><circle cx="604" cy="156" r="6" fill="#b27c67"/></g>)
        }
        _ => {
            svgr!(<g stroke={INK} stroke-width="3"><rect x="40" y="96" width="191" height="111" fill="#d9e4d6"/><rect x="48" y="104" width="174" height="94" fill="#a4c3c1"/><path d="M48 184l39-35 29 20 34-37 72 54v13H48Z" fill="#859e91" stroke="none"/><path d="M132 103v96M49 145h173" stroke="#dfe5d2" stroke-width="5"/><rect x="499" y="96" width="179" height="124" fill="#a4a292"/><rect x="510" y="108" width="157" height="99" fill="#dfdfbd"/><path d="M533 130h88m-88 24h110m-110 24h72" stroke="#82978c"/><path d="M515 129l4 4 9-11m-13 32l4 4 9-11" fill="none" stroke="#40816e"/></g>)
        }
    };
    let prop =
        if chapter == "The response" || chapter == "At your desk" || chapter == "Knowledge check" {
            "HANDOFF RECORDED"
        } else {
            "REVIEW IN PROGRESS"
        };
    svgr!(<g><rect width="768" height="576" fill={wall}/><path d="M0 68h768v10H0Z" fill={panel}/><path d="M0 275h768v111H0Z" fill={panel}/><path d="M0 277h768" stroke={INK} stroke-width="3"/>{set}
      <rect x="303" y="90" width="161" height="46" rx="4" fill="#f1e5c9" stroke={INK} stroke-width="2.5"/><text x="383" y="109" text-anchor="middle" font-family="Courier" font-size="10" fill={INK}>"AGENTDAY / WORKPLACE"</text><text x="383" y="125" text-anchor="middle" font-family="Arial" font-size="13" font-weight="bold" fill={INK}>{location.to_owned()}</text>
      <path d="M0 352l768-12v45H0Z" fill="#c49c77" stroke={INK} stroke-width="3"/>
      <rect x="267" y="302" width="232" height="49" rx="5" fill="#385752" stroke={INK} stroke-width="3"/>
      <text x="382" y="321" text-anchor="middle" font-family="Courier" font-size="12" fill="#c6dcc1">{exhibit.to_owned()}</text>
      <text x="382" y="339" text-anchor="middle" font-family="Courier" font-size="10" fill="#dee5b1">{prop}</text>
      <circle cx="281" cy="337" r="2.5" fill={if (t as i32)%2==0{"#c7d987"}else{"#7f9a67"}}/></g>)
}
/// A broadcast set with a practical CRT and a movable camera.
pub fn studio(format: &str, t: f32, talking: bool, pose: &str) -> Svgr<'static> {
    let dot = actor("Dot", 185., 130., 1.60, false, t, talking, pose, Art::Cel);
    let (accent, tag) = match format {
        "replay" => ("#efa36c", "THE REPLAY"),
        "casefile" => ("#a5d6cd", "THE CASE FILE"),
        "callin" => ("#eac783", "THE CALL-IN"),
        "dispatch" => ("#c4d691", "SHIFT DISPATCH"),
        "roundtable" => ("#efbaa0", "ROUNDTABLE"),
        "whiteboard" => ("#abd9d1", "BOARD NOTES"),
        _ => ("#e7a9ac", "AT THE DESK"),
    };
    let prop = match format {
        "casefile" => {
            svgr!(<g transform="rotate(-7 101 287)"><path d="M47 281h38l8-8h34l8 7h34l-7 23H51Z" fill="#e4b675" stroke="#4e3847" stroke-width="3"/><path d="M55 276l88-4 9 19-90 5Z" fill="#f7e2bb"/><path d="M69 282l54-3m-51 8l39-2" stroke="#9c8575" stroke-width="2"/></g>)
        }
        "replay" => {
            svgr!(<g><rect x="61" y="278" width="112" height="22" rx="4" fill="#403c48" stroke="#bca187" stroke-width="2"/><path d="M73 289l10-6v12Zm11 0l10-6v12Zm25-7 13 7-13 7Z" fill="#ebbc89"/><circle cx="146" cy="289" r="5" fill="#b77971"/></g>)
        }
        "callin" => {
            svgr!(<g><path d="M57 297l6-21h53l10 21Z" fill="#6f9691" stroke="#2a3440" stroke-width="3"/><path d="M55 270q30-19 69 0l-4 10-14-2-2-7q-13-4-26 1l-3 7-15 1Z" fill="#a1c2ad" stroke="#26343c" stroke-width="3"/><path d="M119 277q14-15 13-4t8 1q7-14 8-3" fill="none" stroke="#293746" stroke-width="3"/></g>)
        }
        _ => Svgr::empty(),
    };
    let drapes=(0..16).map(|i|svgr!(<path d={format!("M{} 48q-14 114 -5 268",i*51+8)} fill="none" stroke={if i%2==0{"#583c54"}else{"#302b47"}} stroke-width="20"/>)).collect::<Vec<_>>();
    svgr!(<g><rect width="768" height="576" fill="#30283d"/>{drapes}
      <path d="M70 55l-72 250h228L111 55Z" fill="#e1a68d" opacity=".12"/><path d="M323 46l-116 249h198L359 46Z" fill="#dbaf66" opacity=".08"/>
      <path d="M17 70h359" stroke="#c69a78" stroke-width="3"/><rect x="28" y="84" width="174" height="27" rx="3" fill="#2b293c" stroke={accent}/>
      <circle cx="42" cy="97" r="4" fill={accent}/><text x="53" y="102" font-size="13" font-family="Courier" font-weight="bold" fill="#fff0cf">{tag}</text>
      <path d="M3 317l764-37v94H3Z" fill="#493947"/><path d="M3 339l762-31M3 357l762-22" fill="none" stroke="#a5786f" stroke-width="2"/>
      <rect x="397" y="97" width="329" height="188" rx="20" fill="#182332" stroke="#171c2a" stroke-width="5"/>
      <rect x="391" y="91" width="329" height="186" rx="18" fill="#ac7962" stroke="#231f31" stroke-width="5"/>
      <rect x="401" y="102" width="309" height="162" rx="12" fill="#554552" stroke="#e1ad83" stroke-width="3"/>
      <rect x="418" y="118" width="273" height="135" rx="13" fill="#182832"/>
      <circle cx="701" cy="141" r="6" fill="#ccad8b"/><circle cx="701" cy="168" r="6" fill="#ccad8b"/>
      <path d="M695 204h12m-12 6h12m-12 6h12m-12 6h12" stroke="#281f2b" stroke-width="3"/>
      <path d="M438 279l-17 48m237-48l19 48" stroke="#2a2435" stroke-width="10"/>
      {dot}<path d="M35 301l241-19 75 22-20 57H49Z" fill="#a36958" stroke="#332835" stroke-width="4"/><path d="M37 300l243-18 69 21-243 18Z" fill="#d3a37e" stroke="#513d45" stroke-width="3"/>
      {prop}
      <rect x="88" y="324" width="198" height="25" rx="3" fill="#333349"/><text x="186" y="342" text-anchor="middle" font-family="Courier" font-size="15" font-weight="bold" fill="#f8e6bd">"DOT MATRIX  /  HR"</text>
      <path d="M232 296l6-28" stroke="#242b37" stroke-width="5"/><ellipse cx="240" cy="265" rx="6" ry="10" fill="#302e3a" stroke="#cfaa86" stroke-width="2"/>
    </g>)
}
pub fn tape(t: f32) -> Svgr<'static> {
    let sec = t as i32;
    let time = format!("00:{:02}:{:02}", sec / 60, sec % 60);
    let band = (t * 33.) % 578.;
    let noise=(0..12).map(|i|{let n=(i*131+(t*12.) as i32*73)%739;svgr!(<path d={format!("M{} {}h{}",n,(n*31+i*17)%558+8,5+i%13)} stroke="#e1e3c9" opacity=".20" stroke-width="1"/>) }).collect::<Vec<_>>();
    let scans = (0..144)
        .map(|i| format!("M0 {}h768", i * 4))
        .collect::<String>();
    svgr!(<g><path d={scans} fill="none" stroke="#142d3d" stroke-width="1" opacity=".09"/><rect y={band} width="768" height="5" fill="#faf8de" opacity=".045"/>{noise}
      <path d="M0 0h768v576H0Z" fill="none" stroke="#101e29" stroke-width="16" opacity=".62"/>
      <path d="M0 4h768m-768 568h768" stroke="#1e2735" stroke-width="7"/>
      <text x="30" y="39" fill="#d9909b" opacity=".67" font-family="Courier" font-size="16" font-weight="bold">"PLAY  SP"</text>
      <text x="28" y="39" fill="#f8f0d9" font-family="Courier" font-size="16" font-weight="bold">"PLAY  SP"</text>
      <text x="738" y="39" text-anchor="end" fill="#f8f0d9" font-family="Courier" font-size="16">{time}</text></g>)
}

// A phosphor mask and fixed tape grain sit on the tube glass, inside its bezel.
pub fn crt_glass() -> Svgr<'static> {
    svgr!(<g><defs><pattern id="phosphor" width="41" height="26" patternUnits="userSpaceOnUse">
    <path d="M14 1h2M8 20h1M34 6h1M37 15h2M31 16h4M34 9h1M33 21h1M4 8h4M16 5h2M16 6h1M16 25h1M10 3h1M15 25h4M31 8h1M5 19h1M11 24h1M40 14h1M26 14h1M29 1h1M5 5h4M38 6h4M19 18h1M0 16h4M33 25h1M21 7h2M2 24h1M9 9h1M29 9h1M2 24h1M32 19h2M34 18h4M17 10h1M10 12h4M26 10h1M24 18h1M11 14h2M15 13h2M5 3h2M29 9h4M39 11h1M18 17h1M25 9h2M9 15h1M30 24h4M16 14h4M40 24h4M9 21h1M32 24h2M38 3h1M25 14h2M32 1h1M8 15h4M11 6h2M25 12h1M39 13h1M38 25h1M6 23h1M0 22h1M37 8h1M25 7h1M24 13h2M18 21h4M29 24h4M16 4h2M10 25h2M3 20h1M23 19h1M34 0h4M8 8h4M36 4h1M40 18h4M7 8h4M14 24h1M7 11h1M1 5h1M22 23h1M23 6h4M28 4h1M38 17h2M11 19h1M4 9h1M9 16h2M29 10h2M26 5h2M17 14h1M17 5h1M19 4h1M9 5h4M34 15h2M35 16h1M35 10h1M39 2h1M7 10h1M35 2h1M15 23h2M21 6h4M11 14h1M1 2h4M16 3h4M26 7h4M5 5h2M5 4h1M5 22h2M32 11h1M32 12h1M5 13h4M23 5h1M37 15h1M24 21h1M0 13h1" stroke="#f8f6d3" stroke-opacity=".32" stroke-width=".95"/>
    <path d="M31 23h4M14 7h1M16 24h1M10 6h1M17 23h2M4 23h1M33 8h4M36 1h2M28 18h1M11 25h2M14 19h1M24 11h2M25 25h4M1 2h1M12 12h2M34 6h1M29 4h4M6 23h2M3 1h1M30 15h1M27 9h1M5 18h1M25 22h1M14 13h4M0 10h1M7 15h4M19 6h2M36 19h1M36 14h1M32 5h4M10 22h1M19 10h1M16 18h1M16 5h4M17 12h4M33 20h4M34 13h1M5 16h2M25 6h1M0 7h4M20 24h1M25 14h1M7 6h2M6 14h1M38 23h1M3 25h1M25 19h4M30 6h1M12 2h2M30 0h1M17 24h1M37 9h1M37 1h4M27 17h1M26 18h1M28 9h4M37 3h1M28 5h4M29 17h4M0 25h1M38 12h2M9 14h1M11 5h2M4 9h1M14 10h1M28 6h2M18 6h1M31 10h1M8 4h4M35 2h1M0 17h1M8 15h1M35 12h1M12 6h1M37 18h1M6 10h1M24 7h2M25 16h1M14 17h4M31 14h1M29 15h1M9 23h1M32 10h1M27 9h1M13 14h1M18 21h2M11 17h4M19 20h4M30 12h1M27 6h1M25 6h4M20 4h4M40 21h4M22 2h1M14 1h2M31 12h4M1 18h1M34 25h2M14 24h1M0 23h1M8 7h1M37 9h2M24 22h4M36 8h1M35 2h2M30 9h2M37 12h1M3 7h4M3 22h2M39 22h2" stroke="#09191d" stroke-opacity=".38" stroke-width="1.2"/>
    <path d="M0 3h41m-41 4h41m-41 4h41m-41 4h41m-41 4h41m-41 4h41" stroke="#20373c" stroke-opacity=".32" stroke-width="1"/>
    </pattern></defs><rect x="424" y="123" width="261" height="124" fill="url(#phosphor)"/></g>)
}
