import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Maximize,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";

function timeLabel(seconds: number) {
  const s = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
export function LessonFilm({
  src,
  title,
  video,
  position,
  autoPlay,
  onError,
  onEnd,
}: {
  src: string;
  title: string;
  video: RefObject<HTMLVideoElement | null>;
  position: RefObject<number>;
  autoPlay: RefObject<boolean>;
  onError: () => void;
  onEnd: () => void;
}) {
  const deck = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState(0),
    [time, setTime] = useState(position.current);
  const [playing, setPlaying] = useState(false),
    [muted, setMuted] = useState(false),
    [full, setFull] = useState(false);
  useEffect(() => {
    const changed = () => setFull(document.fullscreenElement === deck.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  function toggle() {
    const player = video.current;
    if (!player) return;
    if (player.paused) void player.play().catch(() => {});
    else player.pause();
  }
  return (
    <div className="film-deck" ref={deck}>
      <div className="film-picture">
        <video
          ref={video}
          playsInline
          preload="auto"
          src={src}
          aria-label={title}
          onClick={toggle}
          onError={onError}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          onTimeUpdate={(e) => {
            position.current = e.currentTarget.currentTime;
            setTime(position.current);
          }}
          onLoadedMetadata={(e) => {
            const player = e.currentTarget;
            setDuration(player.duration);
            if (position.current)
              player.currentTime = Math.min(position.current, player.duration);
            if (autoPlay.current) {
              autoPlay.current = false;
              void player.play().catch(() => {});
            }
          }}
          onEnded={() => {
            setPlaying(false);
            onEnd();
            if (document.fullscreenElement === deck.current)
              void document.exitFullscreen().catch(() => {});
          }}
        />
      </div>
      <div
        className="film-controls"
        role="group"
        aria-label="Playback controls"
      >
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause film" : "Play film"}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <span className="film-time">
          {timeLabel(time)} / {timeLabel(duration)}
        </span>
        <input
          type="range"
          aria-label="Film position"
          aria-valuetext={timeLabel(time) + " of " + timeLabel(duration)}
          min="0"
          max={duration || 1}
          step="0.1"
          value={Math.min(time, duration)}
          disabled={!duration}
          onChange={(e) => {
            if (video.current) {
              video.current.currentTime = Number(e.target.value);
              setTime(video.current.currentTime);
            }
          }}
        />
        <select
          aria-label="Playback speed"
          defaultValue="1"
          onChange={(e) => {
            if (video.current)
              video.current.playbackRate = Number(e.target.value);
          }}
        >
          {[0.75, 1, 1.25, 1.5, 2].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label={muted ? "Unmute film" : "Mute film"}
          onClick={() => {
            if (video.current) video.current.muted = !video.current.muted;
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        {document.fullscreenEnabled && (
          <button
            type="button"
            aria-label={full ? "Exit full screen" : "Enter full screen"}
            onClick={() => {
              if (full) void document.exitFullscreen().catch(() => {});
              else void deck.current?.requestFullscreen().catch(() => {});
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        )}
      </div>
    </div>
  );
}
