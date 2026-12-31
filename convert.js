// แปลง listName.xlsx (ชีตแรก คอลัมน์แรก ข้ามหัวตาราง) เป็น listName.json
const fs = require("fs");
const XLSX = require("xlsx");

function convert() {
    const workbook = XLSX.readFile("listName.xlsx");
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const names = XLSX.utils
        .sheet_to_json(sheet, { header: 1 })
        .slice(1)
        .map((row) => row[0])
        .filter(Boolean)
        .sort();
    fs.writeFileSync("public/listName.json", JSON.stringify(names, null, 2));
    console.log(`public/listName.json: ${names.length} รายชื่อ`);
}

convert();

if (process.argv.includes("--watch")) {
    // watchFile เช็กเป็นรอบ จึงยังทำงานแม้ Excel จะเซฟโดยสร้างไฟล์ใหม่ทับ
    fs.watchFile("listName.xlsx", { interval: 1000 }, () => {
        try {
            convert();
        } catch (err) {
            console.error("แปลง listName.xlsx ไม่ได้:", err.message);
        }
    });
}
