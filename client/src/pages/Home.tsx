import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Accessibility, AlertTriangle, ArrowUpRight, Check, ChevronRight, CircleHelp, Copy, Eye, FileText, Languages, Loader2, MapPin, Mic, MicOff, ScanLine, ShieldCheck, Sparkles, Volume2, WandSparkles } from "lucide-react";
import { trpc } from "@/lib/trpc";

type Profile = "low-vision" | "wheelchair" | "hearing" | "language" | "general";
type Language = "English" | "Tamil" | "Hindi" | "Telugu";
type Mode = "see" | "communicate";

type CommunicationResult = { source: "gemini" | "demo"; original: string; translated: string; pronunciation: string; tone: string };
type SceneAnalysis = { source: "gemini" | "demo"; profile: Profile; language: Language; sceneTitle: string; summary: string; observations: { title: string; detail: string; tone: "good" | "watch" | "info" }[]; nextSteps: string[]; cautions: string[]; confidence: number; issue: { detected: boolean; label: string; severity: "low" | "medium" | "high"; report: string } };

const profiles: { id: Profile; label: string; description: string; icon: typeof Eye }[] = [
  { id: "low-vision", label: "Low vision", description: "Describe what matters around me", icon: Eye },
  { id: "wheelchair", label: "Mobility", description: "Prioritize clear, level routes", icon: Accessibility },
  { id: "hearing", label: "Hearing support", description: "Surface visual alerts and signs", icon: ScanLine },
  { id: "language", label: "Language help", description: "Explain signs in plain words", icon: Languages },
  { id: "general", label: "General visitor", description: "Give me the useful overview", icon: CircleHelp },
];
const modes: { id: Mode; label: string; description: string; icon: typeof Eye }[] = [
  { id: "see", label: "See", description: "Understand a place", icon: Eye },
  { id: "communicate", label: "Communicate", description: "Make a message accessible", icon: Languages },
];

const speechLanguageCodes: Record<Language, string> = { English: "en-IN", Tamil: "ta-IN", Hindi: "hi-IN", Telugu: "te-IN" };

async function makeVideoContactSheet(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.src = url;
  await new Promise<void>((resolve, reject) => { video.onloadedmetadata = () => resolve(); video.onerror = () => reject(new Error("This video could not be read.")); });
  const frameWidth = 420;
  const frameHeight = Math.max(240, Math.round(frameWidth * (video.videoHeight / video.videoWidth || 0.56)));
  const canvas = document.createElement("canvas");
  canvas.width = frameWidth * 3;
  canvas.height = frameHeight + 32;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available in this browser.");
  context.fillStyle = "#18232b";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < 3; index += 1) {
    await new Promise<void>(resolve => { video.onseeked = () => resolve(); video.currentTime = Math.max(0, Math.min(video.duration - 0.05, video.duration * (0.12 + index * 0.38))); });
    context.drawImage(video, frameWidth * index, 0, frameWidth, frameHeight);
    context.fillStyle = "#f26b5e";
    context.fillRect(frameWidth * index, frameHeight, frameWidth, 32);
    context.fillStyle = "white";
    context.font = "bold 14px sans-serif";
    context.fillText(`FRAME ${index + 1}`, frameWidth * index + 12, frameHeight + 21);
  }
  URL.revokeObjectURL(url);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("see");
  const [profile, setProfile] = useState<Profile>("low-vision");
  const [language, setLanguage] = useState<Language>("English");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState("");
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<"image" | "video">("image");
  const [message, setMessage] = useState("I need help finding the accessible entrance.");
  const [analysis, setAnalysis] = useState<SceneAnalysis | null>(null);
  const [communication, setCommunication] = useState<CommunicationResult | null>(null);
  const [analyzePending, setAnalyzePending] = useState(false);
  const [communicatePending, setCommunicatePending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const speechRecognitionRef = useRef<NetrikaSpeechRecognition | null>(null);
  const selectedProfile = useMemo(() => profiles.find(item => item.id === profile)!, [profile]);
  const selectedMode = useMemo(() => modes.find(item => item.id === mode)!, [mode]);
  const analyzeMutation = trpc.scene.analyze.useMutation();
  const communicateMutation = trpc.scene.communicate.useMutation();

  useEffect(() => () => { speechRecognitionRef.current?.abort(); }, []);

  const chooseMode = (next: Mode) => { setMode(next); setAnalysis(null); setCommunication(null); };
  const readFile = async (file: File) => {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) return toast.error("Please choose an image or video file.");
    if (file.size > 50_000_000) return toast.error("Please choose a file under 50 MB.");
    setAnalysis(null); setImageName(file.name);
    if (file.type.startsWith("video/")) {
      try { setVideoPreviewUrl(URL.createObjectURL(file)); setMediaKind("video"); setImageDataUrl(await makeVideoContactSheet(file)); }
      catch { toast.error("Netrika could not read that video. Try a short MP4 or WebM clip."); }
      return;
    }
    setVideoPreviewUrl(null); setMediaKind("image");
    const reader = new FileReader(); reader.onload = () => setImageDataUrl(String(reader.result)); reader.readAsDataURL(file);
  };
  const runAnalysis = async () => {
    if (!imageDataUrl) return toast.error("Add a photo, document, or video first.");
    setAnalyzePending(true);
    try {
      const result = await analyzeMutation.mutateAsync({ imageDataUrl, profile, language, mode: "see", mediaKind });
      setAnalysis(result);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Gemini could not analyze this media right now."); }
    finally { setAnalyzePending(false); }
  };
  const runCommunication = async () => {
    if (!message.trim()) return toast.error("Write a message first.");
    setCommunicatePending(true);
    try {
      const result = await communicateMutation.mutateAsync({ message, language });
      setCommunication(result);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Gemini could not create this communication card right now."); }
    finally { setCommunicatePending(false); }
  };
  const toggleVoiceInput = () => {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) return toast.error("Voice input works in Chrome or Edge. You can type the message here instead.");
    if (isListening) { speechRecognitionRef.current?.stop(); return; }
    const recognition = new Recognition();
    recognition.lang = speechLanguageCodes[language];
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = event => {
      const transcript = Array.from(event.results).map(result => result[0]?.transcript ?? "").join("");
      setMessage(transcript);
      setCommunication(null);
    };
    recognition.onerror = event => {
      setIsListening(false);
      if (event.error === "not-allowed") toast.error("Please allow microphone access to use voice input.");
      else if (event.error !== "aborted") toast.error("Netrika could not understand that audio. Please try again.");
    };
    recognition.onend = () => { setIsListening(false); speechRecognitionRef.current = null; };
    speechRecognitionRef.current = recognition;
    try { recognition.start(); } catch { setIsListening(false); speechRecognitionRef.current = null; toast.error("Voice input could not start. Please try again."); }
  };
  const useSample = () => { setVideoPreviewUrl(null); setMediaKind("image"); setImageDataUrl(`data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#d9e3df"/><rect y="520" width="1200" height="280" fill="#b5c1bf"/><rect x="230" y="170" width="740" height="410" rx="16" fill="#f7f2e8"/><path d="M320 580V300h560v280" fill="#fffaf2" stroke="#263840" stroke-width="10"/><rect x="790" y="240" width="130" height="80" rx="12" fill="#2b7180"/><text x="855" y="292" text-anchor="middle" font-family="Arial" font-size="32" fill="white">LIFT</text></svg>`)}`); setImageName("campus-entrance-demo.svg"); setAnalysis(null); };
  const speak = (text: string) => { if (!("speechSynthesis" in window)) return toast.error("Voice playback is not supported in this browser."); window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = language === "English" ? "en-IN" : language === "Tamil" ? "ta-IN" : language === "Hindi" ? "hi-IN" : "te-IN"; window.speechSynthesis.speak(utterance); };
  const copyText = async (text: string, success: string) => { await navigator.clipboard.writeText(text); toast.success(success); };

  return <div className="netrika-shell">
    <header className="topbar"><a className="brand" href="/" aria-label="Netrika home"><span className="brand-mark"><Eye size={17} /></span><span>Netrika</span><span className="brand-dot">AI</span></a><nav className="topnav"><a className="active" href="#workspace">Workspace</a><a href="#how-it-works">How it works</a><span className="api-chip"><span className="status-dot" /> Gemini connected</span></nav><Button variant="outline" className="privacy-btn"><ShieldCheck size={15} /> Privacy first</Button></header>
    <main id="workspace" className="main-layout">
      <section className="intro-row"><div><p className="eyebrow"><span className="signal-line" /> ACCESSIBILITY COPILOT</p><h1>See the <em>next step.</em></h1><p className="lede">Netrika uses Gemini to turn the world around you into clear, personalized guidance — one moment at a time.</p></div><div className="intro-note"><Sparkles size={18} /><span>Built for people, not perfect pictures.<br /><strong>Uncertainty is always shown.</strong></span></div></section>
      <section className="mode-bar" aria-label="Netrika modes">{modes.map(item => { const Icon = item.icon; return <button key={item.id} className={`mode-tab ${mode === item.id ? "selected" : ""}`} onClick={() => chooseMode(item.id)}><Icon size={18} /><span><b>{item.label}</b><small>{item.description}</small></span>{mode === item.id && <Check size={15} />}</button>; })}</section>
      {mode !== "communicate" && <section className="profile-strip" aria-label="Choose your accessibility profile"><div className="strip-label"><span>01</span><strong>Who are we helping?</strong></div><div className="profile-options">{profiles.map(item => { const Icon = item.icon; return <button key={item.id} className={`profile-option ${profile === item.id ? "selected" : ""}`} onClick={() => { setProfile(item.id); setAnalysis(null); }}><Icon size={17} /><span><b>{item.label}</b><small>{item.description}</small></span>{profile === item.id && <Check size={15} className="profile-check" />}</button>; })}</div></section>}
      {mode === "communicate" ? <section className="communication-layout"><Card className="capture-card"><CardHeader className="section-header"><div><p className="section-kicker">01 / COMMUNICATE</p><CardTitle>Make a message easier to share</CardTitle><CardDescription>Speak or type in English, Tamil, Hindi, or Telugu. Gemini turns it into a clear, respectful card.</CardDescription></div><Languages className="header-icon" size={20} /></CardHeader><CardContent><textarea className="message-input" value={message} onChange={event => { setMessage(event.target.value); setCommunication(null); }} placeholder="Type what you want to say..." aria-label="Communication message" /><div className="voice-input-row"><Button variant="outline" className={`voice-input-btn ${isListening ? "recording" : ""}`} onClick={toggleVoiceInput} aria-pressed={isListening}>{isListening ? <><MicOff size={16} /> Stop listening</> : <><Mic size={16} /> Speak message</>}</Button><span className="voice-status">{isListening ? `Listening in ${language}...` : `Voice input: ${language}`}</span></div><div className="language-grid">{(["English", "Tamil", "Hindi", "Telugu"] as Language[]).map(item => <button key={item} className={`language-btn ${language === item ? "selected" : ""}`} onClick={() => { setLanguage(item); setCommunication(null); }}>{item}{language === item && <Check size={14} />}</button>)}</div><Button className="analyze-btn" onClick={runCommunication} disabled={communicatePending}>{communicatePending ? <><Loader2 className="spin" size={17} /> Asking Gemini...</> : <><Sparkles size={17} /> Create communication card</>}</Button><p className="secure-note"><Mic size={14} /> Audio is converted to editable text in your browser.</p></CardContent></Card>{communication ? <Card className="communication-result"><CardHeader><p className="section-kicker">02 / READY TO SHARE {communication.source === "demo" && <Badge variant="secondary" className="demo-badge">Sample</Badge>}</p><CardTitle>{communication.translated}</CardTitle><CardDescription>{communication.tone}</CardDescription></CardHeader><CardContent><div className="pronunciation"><small>PRONUNCIATION HELP</small><strong>{communication.pronunciation || "Use the large card below to show someone."}</strong></div><div className="communication-actions"><Button onClick={() => speak(communication.translated)}><Volume2 size={16} /> Read aloud</Button><Button variant="outline" onClick={() => copyText(communication.translated, "Message copied.")}><Copy size={16} /> Copy message</Button></div></CardContent></Card> : <section className="empty-state"><div className="empty-orbit"><Languages size={30} /></div><div><h2>Your message card will appear here</h2><p>Speak or type a sentence, choose one of the four languages, and Netrika will make it easier to communicate.</p></div></section>}</section> : <>
        <div className="work-grid"><Card className="capture-card"><CardHeader className="section-header"><div><p className="section-kicker">02 / SEE</p><CardTitle>What are you looking at?</CardTitle><CardDescription>Upload a photo or a short walkthrough video for directions.</CardDescription></div><div className="step-number">02</div></CardHeader><CardContent><input ref={fileRef} type="file" accept="image/*,video/*" className="sr-only" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); }} /><button className={`dropzone ${imageDataUrl ? "has-image" : ""}`} onClick={() => fileRef.current?.click()} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const file = event.dataTransfer.files?.[0]; if (file) void readFile(file); }}>{videoPreviewUrl ? <><video src={videoPreviewUrl} controls muted playsInline /><span className="image-overlay"><ScanLine size={22} /><b>Video sampled into 3 frames</b><small>{imageName}</small></span></> : imageDataUrl ? <><img src={imageDataUrl} alt="Selected scene" /><span className="image-overlay"><ScanLine size={22} /><b>Replace media</b><small>{imageName}</small></span></> : <span className="drop-content"><span className="upload-icon"><ArrowUpRight size={22} /></span><b>Drop an image or video here</b><small>JPG, PNG, MP4, WebM · up to 50MB</small></span>}</button><div className="capture-actions"><Button variant="outline" onClick={useSample}><WandSparkles size={16} /> Try sample scene</Button><span className="or-note">Videos become a visual sequence for Gemini</span></div></CardContent></Card>
          <Card className="settings-card"><CardHeader className="section-header"><div><p className="section-kicker">03 / MAKE IT YOURS</p><CardTitle>How should we explain it?</CardTitle><CardDescription>Choose a language for the guidance.</CardDescription></div><Languages className="header-icon" size={20} /></CardHeader><CardContent><div className="language-grid">{(["English", "Tamil", "Hindi", "Telugu"] as Language[]).map(item => <button key={item} className={`language-btn ${language === item ? "selected" : ""}`} onClick={() => { setLanguage(item); setAnalysis(null); }}>{item}{language === item && <Check size={14} />}</button>)}</div><div className="profile-summary"><selectedProfile.icon size={18} /><div><small>Guidance for</small><strong>{selectedProfile.label}</strong></div><ChevronRight size={16} /></div><Button className="analyze-btn" onClick={runAnalysis} disabled={analyzePending}>{analyzePending ? <><Loader2 className="spin" size={17} /> Asking Gemini...</> : <><ScanLine size={17} /> Analyze with Gemini</>}</Button><p className="secure-note"><ShieldCheck size={14} /> Your media is sent securely and not saved by this demo.</p></CardContent></Card></div>
          {!analysis && <section className="empty-state"><div className="empty-orbit"><Eye size={30} /></div><div><h2>Your guidance will appear here</h2><p>Netrika will describe what matters, suggest a next step, and flag anything worth checking.</p></div></section>}
          {analysis && <section className="results-section" aria-live="polite"><div className="results-head"><div><p className="section-kicker">04 / {selectedMode.label.toUpperCase()} GUIDANCE {analysis.source === "demo" && <Badge variant="secondary" className="demo-badge">Sample scene</Badge>}</p><h2>{analysis.sceneTitle}</h2><p>{analysis.summary}</p></div><div className="confidence"><span>CONFIDENCE</span><strong>{Math.round(analysis.confidence * 100)}%</strong><div className="confidence-bar"><i style={{ width: `${analysis.confidence * 100}%` }} /></div></div></div><div className="result-columns"><div className="observations">{analysis.observations.map((item, index) => <div className={`observation ${item.tone}`} key={`${item.title}-${index}`}><span className="obs-icon">{item.tone === "good" ? <Check size={16} /> : item.tone === "watch" ? <AlertTriangle size={16} /> : <MapPin size={16} />}</span><div><strong>{item.title}</strong><p>{item.detail}</p></div></div>)}</div><aside className="next-step-card"><span className="next-label"><ArrowUpRight size={15} /> NEXT BEST STEP</span><ol>{analysis.nextSteps.map(step => <li key={step}>{step}</li>)}</ol><Button variant="outline" onClick={() => speak(`${analysis.summary} ${analysis.nextSteps.join(" ")}`)}><Volume2 size={16} /> Read aloud</Button></aside></div><div className="result-footer"><div className="caution"><AlertTriangle size={16} /><span><b>Keep your judgement switched on.</b> {analysis.cautions[0]}</span></div>{analysis.issue.detected && <div className="issue-report"><div><FileText size={17} /><span><b>{analysis.issue.label}</b><small>Suggested report · {analysis.issue.severity} priority</small></span></div><Button variant="outline" size="sm" onClick={() => copyText(analysis.issue.report, "Issue report copied.")}>Copy report</Button></div>}</div></section>}
      </>}
      <section id="how-it-works" className="how-section"><div><p className="section-kicker">WHY NETRIKA</p><h2>Guidance is useful<br />when it is <em>understandable.</em></h2></div><div className="how-points"><div><span>01</span><p><b>Multimodal</b>Gemini understands images, signs, and context — not just words.</p></div><div><span>02</span><p><b>Personal</b>The same place gets a different explanation for every access need.</p></div><div><span>03</span><p><b>Honest</b>Confidence and cautions stay visible, so AI never pretends to be perfect.</p></div></div></section>
    </main><footer className="footer"><span>NETRIKA / GEMINI API DEMO</span><span>Made to make places a little more understandable.</span></footer>
  </div>;
}
