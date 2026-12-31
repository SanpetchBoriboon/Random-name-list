"use client";

import { Button, Card, Input, Modal } from "@heroui/react";
import { useEffect, useRef, useState } from "react";

// วงล้อขนาด 420x740 จุดศูนย์กลางอยู่ขอบซ้าย ชื่อที่ได้คือชื่อในแถบไฮไลต์ (มุม 0)
function drawWheel(canvas, names, angle) {
    const ctx = canvas.getContext("2d");
    ctx.setTransform(2, 0, 0, 2, 0, 0); // คมชัดบนจอ retina
    ctx.clearRect(0, 0, 420, 740);
    ctx.translate(0, 370);

    const circle = (r) => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 2 * Math.PI);
        ctx.fill();
    };

    const gradient = ctx.createLinearGradient(0, -370, 0, 370);
    gradient.addColorStop(0, "#b18cff");
    gradient.addColorStop(1, "#7c5cf6");
    ctx.save();
    ctx.shadowColor = "rgba(124, 92, 246, 0.4)";
    ctx.shadowBlur = 30;
    ctx.fillStyle = gradient;
    circle(400);
    ctx.restore();

    if (names.length > 0) {
        const slice = (2 * Math.PI) / names.length;
        const half = Math.min(slice, Math.PI / 6) / 2;

        // สลับเข้ม-อ่อน ถ้าจำนวนเป็นเลขคี่ ช่องสุดท้ายใช้สีกลาง จะได้ไม่ซ้ำกับช่องแรก
        names.forEach((_, i) => {
            const odd = names.length % 2 === 1 && i === names.length - 1;
            ctx.fillStyle = odd ? "#8f6cf7" : i % 2 ? "#a98bff" : "#7550e8";
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, 400, angle + (i - 0.5) * slice, angle + (i + 0.5) * slice);
            ctx.fill();
        });

        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 400, -half, half);
        ctx.fill();

        ctx.fillStyle = "#fff";
        ctx.font = `20px ${getComputedStyle(document.body).fontFamily}`;
        ctx.textBaseline = "middle";
        names.forEach((name, i) => {
            ctx.save();
            ctx.rotate(angle + i * slice);
            ctx.fillText(name, 210, 0, 170);
            ctx.restore();
        });

        ctx.beginPath(); // ปุ่มสามเหลี่ยมชี้ชื่อที่ได้
        ctx.moveTo(182, -9);
        ctx.lineTo(197, 0);
        ctx.lineTo(182, 9);
        ctx.fill();
    }

    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 395, 0, 2 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    circle(132);
    ctx.fillStyle = "#fff";
    circle(115);
}

export default function Home() {
    const canvasRef = useRef(null);
    const loadedRef = useRef(null); // เนื้อไฟล์รายชื่อที่โหลดล่าสุด
    const [names, setNames] = useState([]);
    const [picked, setPicked] = useState([]);
    const [spinning, setSpinning] = useState(false);
    const [winner, setWinner] = useState(null); // ชื่อล่าสุดที่ยังกด "สุ่มใหม่" ได้
    const [popup, setPopup] = useState(null);
    const [stopped, setStopped] = useState(null); // ค้างวงล้อไว้ที่ผลล่าสุด

    async function loadNames() {
        try {
            const res = await fetch("/listName.json?t=" + Date.now()); // กัน cache
            if (!res.ok) throw new Error(res.status);
            loadedRef.current = await res.text();
            setNames(JSON.parse(loadedRef.current));
            setPicked([]);
            setWinner(null);
            setStopped(null);
        } catch (err) {
            console.error(err);
            setPopup({ icon: "😵", title: "เกิดข้อผิดพลาด", text: "โหลดรายชื่อไม่ได้" });
        }
    }

    useEffect(() => {
        loadNames();
    }, []);

    // ตอน dev: โหลดใหม่เมื่อไฟล์รายชื่อเปลี่ยน เฉพาะก่อนเริ่มสุ่ม จะได้ไม่ล้างผลกลางเกม
    useEffect(() => {
        if (process.env.NODE_ENV !== "development" || spinning || picked.length > 0) return;
        const timer = setInterval(async () => {
            const text = await fetch("/listName.json?t=" + Date.now())
                .then((res) => (res.ok ? res.text() : null))
                .catch(() => null);
            if (text && loadedRef.current && text !== loadedRef.current) loadNames();
        }, 2000);
        return () => clearInterval(timer);
    }, [spinning, picked]);

    useEffect(() => {
        const draw = () => drawWheel(canvasRef.current, stopped?.pool ?? names, stopped?.angle ?? 0);
        draw();
        // canvas ไม่วาดใหม่เองเมื่อฟอนต์โหลดเสร็จ
        document.fonts.load(`20px ${getComputedStyle(document.body).fontFamily}`, names.join("")).then(draw);
    }, [names, stopped]);

    function spin(pool, done) {
        if (pool.length === 0) return;
        setSpinning(true);
        setWinner(null);
        setPopup(null);

        const index = Math.floor(Math.random() * pool.length);
        // หมุน 5 รอบ แล้วหยุดให้ชื่อที่ได้อยู่กลางแถบไฮไลต์พอดี
        const target = 2 * Math.PI * (5 + 1 - index / pool.length);
        const startTime = performance.now();

        function animate(time) {
            const progress = Math.max(0, Math.min((time - startTime) / 6000, 1));
            const angle = target * (1 - Math.pow(1 - progress, 4));
            drawWheel(canvasRef.current, pool, angle);
            if (progress < 1) return requestAnimationFrame(animate);

            const name = pool[index];

            setStopped({ pool, angle: target });
            setNames(pool.filter((_, i) => i !== index));
            setPicked([...done, name]);
            setWinner(name);
            setPopup({ icon: "🎁", title: "ผู้ที่ถูกสุ่มคือ", text: name, big: true });
            setSpinning(false);
        }

        requestAnimationFrame(animate);
    }

    // คืนชื่อที่เพิ่งได้กลับเข้าวงล้อ แล้วหมุนใหม่
    function redo() {
        if (names.length === 0) {
            setWinner(null);
            setPopup({ icon: "🤔", title: "สุ่มใหม่ไม่ได้", text: "เหลือชื่อนี้ชื่อเดียว ให้แลกกับคนอื่น หรือกดรีเซ็ตเพื่อจับใหม่" });
            return;
        }
        spin([...names, winner].sort(), picked.slice(0, -1));
    }

    function reset() {
        setNames([]);
        setPicked([]);
        setWinner(null);
        setStopped(null);
    }

    function editNames(next) {
        setNames(next);
        setStopped(null);
    }

    function addName(name) {
        if (names.includes(name) || picked.includes(name)) {
            setPopup({ icon: "🤔", title: "เพิ่มไม่ได้", text: `มีชื่อ ${name} อยู่แล้ว` });
            return false;
        }
        editNames([...names, name].sort());
        return true;
    }

    function confirmIfPicked(title, action) {
        const edited = loadedRef.current && picked.length === 0 && names.length > 0 && JSON.stringify(names) !== JSON.stringify(JSON.parse(loadedRef.current));
        if (picked.length === 0 && !edited) return action();
        setPopup({ icon: "⚠️", title, text: "ผลที่สุ่มไว้และรายชื่อที่เพิ่มหรือลบจะหายทั้งหมด", confirm: action });
    }

    return (
        <main className="flex min-h-screen flex-col items-center gap-6 bg-gradient-to-br from-white via-[#f6f2ff] to-[#e6dbff] md:flex-row md:justify-start">
            <div className="relative aspect-[420/740] w-full max-w-[420px] shrink-0 md:w-[min(42vw,calc(100vh*420/740))] md:max-w-none">
                <canvas ref={canvasRef} width={840} height={1480} className="h-full w-full" />
                {/* ทับรูสีขาว: รัศมี 115 จากขนาดวงล้อ 420x740 */}
                <button
                    type="button"
                    aria-label="หมุนวงล้อ"
                    onClick={() => spin(names, picked)}
                    disabled={spinning || names.length === 0}
                    className="group absolute left-0 top-1/2 h-[31.08%] w-[27.38%] -translate-y-1/2 cursor-pointer touch-manipulation disabled:cursor-default"
                >
                    <span className="absolute inset-y-[7%] left-0 right-[14%] flex items-center justify-center rounded-r-full bg-gradient-to-br from-[#b18cff] to-[#6d3ff0] text-4xl font-bold text-white shadow-xl shadow-[#7c5cf6]/50 transition group-active:scale-95 group-disabled:opacity-50">
                        หมุน
                    </span>
                </button>
            </div>

            <section className="flex flex-1 flex-col items-center gap-4 p-3">
                <h1 className="bg-gradient-to-r from-[#9a6bff] to-[#5b2fd6] bg-clip-text whitespace-nowrap py-1 text-center text-2xl font-bold text-transparent lg:text-3xl">วงล้อสุ่มรายชื่อ</h1>
                <div className="flex w-full max-w-xl flex-wrap justify-center gap-2">
                    <Button className="h-28 w-full max-w-xl rounded-3xl bg-gradient-to-r from-[#a67cff] to-[#6d3ff0] text-2xl lg:text-4xl font-bold text-white shadow-xl shadow-[#7c5cf6]/40" onPress={() => spin(names, picked)} isDisabled={spinning || names.length === 0}>
                        หมุนวงล้อ
                    </Button>
                </div>
                <NameList title="สุ่มแล้ว" names={picked} empty="ยังไม่มี" className="w-full max-w-xl" />
                <div className="mt-4 grid w-full max-w-xl grid-cols-1 gap-3 lg:grid-cols-2">
                    <Button variant="ghost" className="h-16 w-full rounded-2xl bg-white/70 text-[#6d3ff0] shadow-sm" onPress={() => confirmIfPicked("รีโหลดรายชื่อ", loadNames)} isDisabled={spinning}>
                        <Icon d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6" />
                        รีโหลดรายชื่อ
                    </Button>
                    <Button variant="ghost" className="h-16 w-full rounded-2xl bg-white/70 text-rose-600 shadow-sm" onPress={() => confirmIfPicked("รีเซ็ต", reset)} isDisabled={spinning}>
                        <Icon d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14" />
                        รีเซ็ต
                    </Button>
                </div>
            </section>

            <NameList
                title="ที่เหลือ"
                names={names}
                empty="ไม่มีรายชื่อ"
                onAdd={addName}
                onRemove={(i) => editNames(names.filter((_, j) => j !== i))}
                disabled={spinning}
                className="w-full md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:rounded-none"
                contentClassName="md:max-h-none md:min-h-0 md:flex-1"
            />

            <Modal.Backdrop isOpen={popup !== null} onOpenChange={(open) => !open && setPopup(null)}>
                <Modal.Container size="lg">
                    <Modal.Dialog aria-label="แจ้งเตือน" className="w-full max-w-[680px] overflow-hidden rounded-[2rem] p-0">
                        <div className="flex flex-col items-center gap-4 bg-gradient-to-b from-[#b18cff] to-[#7c5cf6] px-8 py-14 text-white">
                            <span className="animate-bounce text-9xl">{popup?.icon}</span>
                            <p className="text-3xl opacity-90">{popup?.title}</p>
                        </div>
                        <Modal.Body>
                            <p className={`px-8 py-14 text-center text-foreground ${popup?.big ? "text-7xl font-bold" : "text-2xl"}`}>{popup?.text}</p>
                        </Modal.Body>
                        <Modal.Footer className="grid auto-cols-fr grid-flow-col gap-3 px-8 pb-8">
                            {popup?.big && winner && (
                                <Button variant="secondary" className="h-32 w-full whitespace-normal rounded-xl text-2xl" onPress={redo}>
                                    🙋 ได้ชื่อตัวเอง
                                    <br />
                                    สุ่มใหม่
                                </Button>
                            )}
                            {popup?.confirm ? (
                                <>
                                    <Button variant="secondary" className="h-32 w-full rounded-xl text-3xl" onPress={() => setPopup(null)}>
                                        ยกเลิก
                                    </Button>
                                    <Button
                                        className="h-32 w-full rounded-xl bg-rose-600 text-3xl text-white"
                                        onPress={() => {
                                            setPopup(null);
                                            popup.confirm();
                                        }}
                                    >
                                        ยืนยัน
                                    </Button>
                                </>
                            ) : (
                                <Button className="h-32 w-full rounded-xl bg-[#7c5cf6] text-3xl text-white" onPress={() => (popup?.big && names.length > 0 ? spin(names, picked) : setPopup(null))}>
                                    {popup?.big && names.length > 0 ? "สุ่มต่อ" : "ตกลง"}
                                </Button>
                            )}
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </main>
    );
}

function Icon({ d }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={d} />
        </svg>
    );
}

function NameList({ title, names, empty, className = "", contentClassName = "", onAdd, onRemove, disabled }) {
    return (
        <Card className={`rounded-3xl bg-white/90 shadow-lg shadow-[#7c5cf6]/15 ${className}`}>
            <Card.Header className="flex-row items-center justify-between gap-2">
                <Card.Title className="font-bold text-[#5b2fd6]">{title}</Card.Title>
                <span className="rounded-full bg-[#ede7ff] px-3 font-bold text-[#6d3ff0]">{names.length}</span>
            </Card.Header>
            {onAdd && (
                <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const name = form.elements.name.value.trim();
                        if (name && !disabled && onAdd(name)) form.reset();
                    }}
                >
                    <Input name="name" aria-label="ชื่อใหม่" placeholder="เพิ่มชื่อ" className="min-w-0 flex-1" />
                    <Button type="submit" isIconOnly aria-label="เพิ่มชื่อ" className="bg-[#7c5cf6] text-2xl text-white" isDisabled={disabled}>
                        +
                    </Button>
                </form>
            )}
            <Card.Content className={`max-h-80 overflow-y-auto ${contentClassName}`}>
                {names.length === 0 ? (
                    <p className="py-2 text-center opacity-50">{empty}</p>
                ) : (
                    <ol>
                        {names.map((n, i) => (
                            <li key={i} className="flex items-center gap-3 border-b border-[#eee8ff] py-1 last:border-0">
                                <span className="w-7 text-right text-[#a98bff]">{i + 1}</span>
                                <span className="flex-1">{n}</span>
                                {onRemove && (
                                    <Button variant="ghost" isIconOnly aria-label={`ลบ ${n}`} className="text-2xl text-rose-500" onPress={() => onRemove(i)} isDisabled={disabled}>
                                        ×
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ol>
                )}
            </Card.Content>
        </Card>
    );
}
