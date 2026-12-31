"use client";

import { Button, Card, Modal } from "@heroui/react";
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

    const redoButton = winner && (
        <Button variant="secondary" size="lg" onPress={redo}>
            🙋 ได้ชื่อตัวเอง สุ่มใหม่
        </Button>
    );

    return (
        <main className="flex min-h-screen flex-col items-center gap-6 md:flex-row md:justify-start">
            <canvas ref={canvasRef} width={840} height={1480} className="h-auto w-full max-w-[420px] md:h-screen md:w-auto md:max-w-[50vw] md:object-contain md:object-left" />

            <section className="flex flex-1 flex-col items-center gap-4 p-3">
                <h1 className="text-3xl font-bold">🎡 วงล้อสุ่มรายชื่อ</h1>
                <div className="flex flex-wrap justify-center gap-2">
                    <Button onPress={() => spin(names, picked)} isDisabled={spinning || names.length === 0}>
                        หมุนวงล้อ
                    </Button>
                    <Button variant="outline" onPress={reset} isDisabled={spinning}>
                        รีเซ็ต
                    </Button>
                    <Button variant="outline" onPress={loadNames} isDisabled={spinning}>
                        🔄 รีโหลดรายชื่อ
                    </Button>
                </div>
                {redoButton}
                <div className="grid w-full max-w-xl grid-cols-2 items-start gap-3">
                    <NameList title="📋 รายชื่อที่เหลือ" names={names} empty="— ไม่มีรายชื่อ —" />
                    <NameList title="✅ รายชื่อที่ถูกสุ่มแล้ว" names={picked} empty="— ยังไม่มี —" />
                </div>
            </section>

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
                            {winner && (
                                <Button variant="secondary" className="h-32 w-full whitespace-normal rounded-xl text-2xl" onPress={redo}>
                                    🙋 ได้ชื่อตัวเอง
                                    <br />
                                    สุ่มใหม่
                                </Button>
                            )}
                            <Button className="h-32 w-full rounded-xl bg-[#7c5cf6] text-3xl text-white" onPress={() => setPopup(null)}>
                                ตกลง
                            </Button>
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </main>
    );
}

function NameList({ title, names, empty }) {
    return (
        <Card>
            <Card.Header>
                <Card.Title>{title}</Card.Title>
            </Card.Header>
            <Card.Content className="max-h-80 overflow-y-auto">
                {names.length === 0 ? (
                    <i>{empty}</i>
                ) : (
                    <ol className="list-inside list-decimal">
                        {names.map((n, i) => (
                            <li key={i}>{n}</li>
                        ))}
                    </ol>
                )}
            </Card.Content>
        </Card>
    );
}
