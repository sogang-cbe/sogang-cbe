import LegacySync from '@/components/admin/LegacySync';

export const maxDuration = 60;
// 옛 서버(국내)와 가까운 서울 리전에서 돌린다 — 해외에서 파일 내려받기가 끊기는 문제 대응
export const preferredRegion = 'icn1';

export default function LegacyPage() {
  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold">옛 홈페이지 새 글 가져오기</h1>
      <p className="mt-2 text-[14px] text-sg-steel break-keep">
        옛 홈페이지(chemeng.sogang.ac.kr)에 9월 백업 이후 올라온 글 가운데 새 홈페이지에 없는 글을 찾아 옮깁니다.
        연구 및 학술 활동·세미나·학사·취업/장학·갤러리 게시판만 보며, 본문 그림과 첨부파일도 함께 옮깁니다.
        같은 글은 두 번 들어가지 않으니 여러 번 눌러도 됩니다.
      </p>
      <p className="mt-2 text-[13px] text-sg-cardinal break-keep">도메인을 새 홈페이지로 옮기기 전까지만 동작합니다. 옮긴 뒤에는 옛 홈페이지에 접속할 수 없습니다.</p>
      <LegacySync />
    </div>
  );
}
