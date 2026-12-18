export const CAMERA_COMPANION_PREVIEW_ENTRY="camera-preview";
export const CAMERA_COMPANION_HOME_ENTRY="camera-home";
export const CAMERA_COMPANION_HOME_ROUTE="/teacher/textbook?entry="+CAMERA_COMPANION_HOME_ENTRY;
export const CAMERA_COMPANION_SIGN_IN_ROUTE="/account?continue=camera-companion";

const copy:Record<string,readonly [string,string,string]>={
 "zh-TW":["老師，看這裡","把課本、作業或筆記對準相機。","開始伴讀"],
 "zh-CN":["老师，看这里","把课本、作业或笔记对准相机。","开始伴读"],
 en:["Teacher, look here","Point your camera at a textbook, homework, or notes.","Start camera study"],
 ja:["先生、ここを見て","教科書や宿題、ノートにカメラを向けましょう。","一緒に読み始める"],
 es:["Profe, mira aquí","Apunta la cámara al libro, a los deberes o a tus apuntes.","Empezar a estudiar"],
 "pt-BR":["Prof, olha aqui","Aponte a câmera para o livro, a tarefa ou suas anotações.","Começar a estudar"],
 id:["Guru, lihat ini","Arahkan kamera ke buku pelajaran, PR, atau catatanmu.","Mulai belajar"],
 fr:["Regarde, prof !","Dirige la caméra vers ton manuel, tes devoirs ou tes notes.","Commencer à étudier"],
 de:["Schau mal, Coach","Richte die Kamera auf dein Lehrbuch, deine Aufgaben oder Notizen.","Lernen starten"],
 ko:["선생님, 여기 봐 주세요","교과서, 숙제 또는 노트에 카메라를 향해 주세요.","함께 읽기 시작"],
 vi:["Thầy cô ơi, xem chỗ này","Hướng camera vào sách, bài tập hoặc vở ghi của bạn.","Bắt đầu học cùng"],
 th:["คุณครู ดูตรงนี้หน่อย","หันกล้องไปที่หนังสือเรียน การบ้าน หรือสมุดจด","เริ่มอ่านกับครู"],
};
export function cameraCompanionEntryCopy(locale:string){
 return copy[locale]??copy[locale.split("-")[0]]??copy.en;
}
