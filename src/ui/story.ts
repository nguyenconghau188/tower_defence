import {languagePicker} from './language';
import './story.css';

export const stories = {
  1: {
    place: 'Tiền đồn khai khoáng',
    pages: [
      ['Mầm xanh trên đất đỏ', 'Năm 2186, đoàn thám hiểm Bình Minh rời Trái Đất để xây dựng khu định cư đầu tiên của loài người trên Sao Hỏa. Sau bảy tháng bay, thứ đầu tiên chúng tôi lấy ra khỏi khoang hàng là một hộp hạt cà chua.'],
      ['Tiếng gõ dưới chân', 'Ngày thứ mười hai, mũi khoan chạm vào một hang rỗng. Từ dưới sâu, có thứ gì đó gõ lại. Mặt đất nứt toác. Hàng trăm con quái vật tràn qua xác tàu vận tải, lao thẳng về phía khu trú ẩn.']
    ],
    goal: 'Giữ cổng xanh để bảo vệ trạm dưỡng khí và những người đang trú bên trong.',
    image:new URL('./boarding.png',import.meta.url).href,
    alt:'Đoàn thám hiểm lên tàu sơ tán tại tiền đồn',
    ending: 'Bạn đã cứu được cả tiền đồn. Trạm dưỡng khí vẫn chạy khi nhóm đầu tiên lên tàu sơ tán. Qua bộ đàm, Mai báo đoàn xe cuối đang tiến vào Hẻm núi Lam. Họ vẫn cần bạn bảo vệ bãi đáp.'
  },
  2: {
    place: 'Hẻm núi Lam',
    pages: [
      ['Chuyến xe cuối cùng', 'Trạm dưỡng khí vẫn chạy, nhưng vết nứt đã lan tới chân nhà kính. Chúng tôi bỏ lại máy khoan, chất bình oxy lên xe và lên đường tới bãi đáp. Chị Mai, kỹ sư nông nghiệp, ôm theo khay cà chua vừa nhú lá.'],
      ['Hai phía vách đá', 'Bão cát xóa mất dấu bánh xe. Trên màn hình radar, hai đàn quái đang khép vòng vây từ hai nhánh hẻm núi. Giữa chúng là một sinh vật khổng lồ phủ tinh thể lam. Mỗi bước chân của nó làm rung cả cửa kính buồng lái.']
    ],
    goal: 'Giữ lối vào bãi đáp cho tới khi người cuối cùng lên tàu Bình Minh.',
    image:new URL('./liftoff.png',import.meta.url).href,
    alt:'Tàu Bình Minh cất cánh từ Hẻm núi Lam',
    ending: 'Bạn đã giữ được bãi đáp. Cửa tàu khép lại sau người cuối cùng, vừa lúc cát đỏ phủ kín đường băng. Khi Bình Minh lên tới quỹ đạo, chị Mai gửi về Trái Đất bức ảnh một mầm cây với dòng chữ “Chúng tôi đã đưa tất cả mọi người về nhà.”'
  },
  3: {
    place:'Trạm kiểm dịch Phobos',
    pages:[
      ['Hành khách thứ 87','Tàu Bình Minh chở 86 người rời Sao Hỏa. Khi tàu ghé trạm kiểm dịch Phobos, máy quét đếm được 87 nhịp tim. Nhịp cuối cùng phát ra từ một thùng mẫu đá trong khoang hàng.'],
      ['Cánh cửa cuối cùng','Nắp thùng bật tung. Từ những khe nứt tím, cả đàn bọ tràn vào đường hầm. Mai vừa khóa cửa khu cách ly thì sàn trạm rung lên. Máy tạo trọng lực đang tắt dần.']
    ],
    goal:'Giữ cửa khu cách ly. Khi trọng lực yếu, quái mặt đất chạy nhanh hơn 25% trong 10 giây.',
    image:new URL('./home.png',import.meta.url).href,
    alt:'Đoàn thám hiểm ngắm Trái Đất bên khay cà chua',
    ending:'Cửa khu cách ly vẫn nguyên vẹn. Máy quét đếm lại đúng 86 nhịp tim. Nhiều tháng sau, khi Trái Đất hiện ra ngoài ô cửa, Mai đặt khay cà chua bên cửa kính. Cây đầu tiên đã ra hoa.'
  },
  4:{
    place:'Lõi tàu Bình Minh',
    pages:[
      ['Còn chín phút','Trạm quỹ đạo vừa cấp phép cập bến thì đèn trên tàu chuyển đỏ. Mai đặt tay lên vách. Từ cả hai khoang hàng vang lên tiếng gõ quen thuộc.'],
      ['Những quả trứng ngủ đông','Máy quét ở Phobos chỉ đếm nhịp tim. Những quả trứng trong lớp cách nhiệt đã ngủ suốt chuyến bay. Giờ chúng nở, và cả đàn đang tìm đến nơi ấm nhất trên tàu.']
    ],
    goal:'Giữ lõi xanh ở giữa tàu. Quái tràn từ hai cửa đỏ. Bọ mẹ chết sẽ tách thành 4 bọ con.',
    image:new URL('./docking.png',import.meta.url).href,
    alt:'Tàu Bình Minh tiến vào trạm quỹ đạo Trái Đất',
    ending:'Lõi năng lượng vẫn sáng. Hai khoang hàng đã được cách ly và cả 86 người đều an toàn. Khi tàu khớp vào cầu dẫn, Mai nghe giọng con gái qua bộ đàm. “Mẹ ơi, con nhìn thấy tàu của mẹ rồi!”'
  },
  5:{
    place:'Đoàn xe Mặt Trăng',
    pages:[
      ['Tín hiệu từ cực Nam','Vừa rời tàu Bình Minh, Mai nhận được một cuộc gọi từ trạm nghiên cứu Mặt Trăng. Băng dưới đáy hố vừa tan. Trong tiếng rè của bộ đàm, cô nghe rõ ba tiếng gõ.'],
      ['Đừng bỏ lại xe cuối','Ba xe chở các nhà nghiên cứu đang chạy về mái vòm trú ẩn. Xe cuối chở cả kho hạt giống của trạm. Sau lưng họ, từng khe nứt trên đường lần lượt đỏ lên.']
    ],
    goal:'Xây trụ giữa hang đỏ và xe cuối. Quái đổi hang ở đợt 10 và 19. Bán trụ lúc nghỉ để nhận lại toàn bộ tiền.',
    image:new URL('./haven.png',import.meta.url).href,
    alt:'Đoàn xe đưa các nhà nghiên cứu và hạt giống đến mái vòm',
    ending:'Cả ba xe đã vào trạm. Khi cửa khoang điều áp khép lại, người lái xe cuối trao cho Mai một hộp hạt giống. Trên nắp có dòng chữ “Vụ mùa đầu tiên trên Mặt Trăng”.'
  },
  6:{
    place:'Nhà kính Trăng non',
    pages:[
      ['Hạt giống cuối cùng','Trong hộp chỉ còn một hạt cà chua. Mai vừa đặt nó xuống luống đất thì nghe ba tiếng gõ. Lần này, tiếng thứ ba vọng xuống từ mái kính.'],
      ['Vòng xoắn quanh vườn','Đàn bọ đang men theo đường ống nước xoắn quanh khu vườn. Mai vừa đóng cổng thì bóng một con ong khổng lồ lướt qua mái kính. Nó bay thẳng về trạm bơm ở giữa vườn.']
    ],
    goal:'Giữ nhà kính ở giữa. Đặt trụ giữa hai vòng đường để bắn cả hai lượt. Ong bay tắt từ bên phải. Khi trọng lực yếu, quái mặt đất chạy nhanh hơn 25% trong 10 giây.',
    image:new URL('./home.png',import.meta.url).href,
    alt:'Đoàn thám hiểm bên khay cà chua nhìn về Trái Đất',
    ending:'Trạm bơm vẫn chạy. Ba tháng sau, Mai bổ quả cà chua đầu tiên thành những lát mỏng để cả đội cùng nếm. Cô hong khô 86 hạt, mỗi người giữ một hạt cho vụ sau.'
  },
  7:{
    place:'Đài tiếp sóng Selene',
    pages:[
      ['Bản tin còn thiếu','Mai gửi 86 lời nhắn về Trái Đất, mỗi người một lời chúc kèm ảnh vụ mùa đầu tiên. Đài Selene báo đã chuyển 85 tin. Tin cuối, gửi cho con gái Mai, vẫn nằm trong hàng đợi.'],
      ['Dưới chân ăng-ten','Đường cáp dưới vành hố rung lên. Bọ đào hang đã luồn qua khúc cua đầu tiên. Sau lưng chúng, một vòm sáng xanh đang che cả đàn quái tiến về đài.']
    ],
    goal:'Giữ đài liên lạc. Canh vòng vàng nơi Bọ đào hang trồi lên. Hạ Hộ vệ Lam để phá khiên của đàn quái.',
    image:new URL('./selene.png',import.meta.url).href,
    alt:'Hai người đứng bên chảo ăng-ten Selene hướng về Trái Đất',
    ending:'Đèn báo nhảy lên 86. Vài giây sau, loa trực ban vang lên ba tiếng gõ, rồi tiếng con gái Mai cười. “Mẹ nhớ mật hiệu của hai mẹ con mình chứ?” Mai gõ lại ba lần.'
  },
  8:{
    place:'Trạm băng Shackleton',
    pages:[
      ['Ba tiếng gõ','“Mẹ tưới cây bằng gì ở trên đó?” Mai chưa kịp trả lời thì máy bơm im bặt. Từ đài Selene, cô nhìn thấy đèn báo đỏ chạy dọc đường ống đến tận miệng hố Shackleton.'],
      ['Hai dòng băng','Đàn quái men theo hai dòng băng, gặp nhau ở van vàng trước trạm bơm. Mỗi lần mũi khoan chạm đá, bụi băng lại cuộn lên che mắt cảm biến.']
    ],
    goal:'Giữ trạm bơm. Đặt trụ sát nút vàng để chặn cả hai đường. Bão băng giảm 20% tầm bắn trong 10 giây.',
    image:new URL('./shackleton.png',import.meta.url).href,
    alt:'Hai nhà du hành bên đường ống dẫn nước từ trạm băng đến nhà kính',
    ending:'Ba tiếng gõ vang trong đường ống. Máy bơm chạy lại. Mai quay cận cảnh giọt nước đọng trên lá cà chua rồi gửi về nhà. “Bằng nước từ một nơi chưa từng thấy Mặt Trời, con ạ.”'
  },
  9:{
    place:'Đồi Lăng Kính',
    pages:[
      ['Tấm gương tối','Nước đã về nhà kính, nhưng dãy đèn trồng cây vụt tắt. Mai lần theo dây điện lên sườn đồi.'],
      ['Dãy gương','Giữa các hàng gương, một đàn bọ đang chạy dọc dây dẫn.']
    ],
    goal:'Đặt Gatling giữa hai đoạn đường song song để bắn được cả hai lượt.',
    image:new URL('./luna.png',import.meta.url).href,
    alt:'Đồi Lăng Kính',
    ending:'Gương xoay về phía Mặt Trời. Một vệt sáng rọi xuống mỏ đá.'
  },
  10:{
    place:'Mỏ Đá Trắng',
    pages:[
      ['Tiếng khoan','Máy khoan vẫn chạy dù thợ mỏ đã rút hết. Mai nghe thấy tiếng móng cào dưới sàn.'],
      ['Giáp đá','Từng lớp đá vỡ ra, để lộ những chiếc mai bọc thép.']
    ],
    goal:'Đặt trụ xuyên giáp dọc đoạn thẳng phía trên.',
    image:new URL('./shackleton.png',import.meta.url).href,
    alt:'Mỏ Đá Trắng',
    ending:'Mũi khoan dừng lại. Trong cabin có bản đồ dẫn lên vườn ươm.'
  },
  11:{
    place:'Vườn Bậc Thang',
    pages:[
      ['Khay hạt cuối','Khi Mai tới, người làm vườn đang ôm khay hạt cuối cùng chạy xuống dốc.'],
      ['Ổ trứng','Bọ con tràn qua từng bậc đá. Đường hẹp dần ở lối vào vườn.']
    ],
    goal:'Dùng sát thương vùng ở khúc cua để dọn bọ con.',
    image:new URL('./haven.png',import.meta.url).href,
    alt:'Vườn Bậc Thang',
    ending:'Khay hạt được chuyển lên bãi đáp. Trên cao, một bóng đen lướt qua.'
  },
  12:{
    place:'Bãi đáp Cánh Bạc',
    pages:[
      ['Hoãn cất cánh','Phi công vừa đóng cửa thì một chiếc ngòi xuyên qua kính buồng lái.'],
      ['Đường bay tắt','Đàn ong bay từ bên trái, băng ngang hai cánh của bãi đáp.']
    ],
    goal:'Dựng phòng không dọc đường bay và giữ tên lửa cho Ong chúa.',
    image:new URL('./liftoff.png',import.meta.url).href,
    alt:'Bãi đáp Cánh Bạc',
    ending:'Tàu chở hạt rời bãi đáp, hướng về kho dự trữ.'
  },
  13:{
    place:'Kho Hạt Giống',
    pages:[
      ['Mật mã cũ','Cửa kho nhận đúng mật mã của Mai nhưng vẫn kẹt cứng. Có thứ gì đó đang đẩy từ bên trong.'],
      ['Vệt chớp','Một chiếc vương miện tím nhô lên giữa đàn bọ. Cứ tám giây, hai đốm sáng lại lao về phía kho.']
    ],
    goal:'Giữ Gatling gần kho để chặn Bọ chớp do Vương hậu gọi ra.',
    image:new URL('./haven.png',import.meta.url).href,
    alt:'Kho Hạt Giống',
    ending:'Cửa kho khép lại. Mai nhận được tín hiệu cầu cứu từ lò luyện.'
  },
  14:{
    place:'Lò luyện Tycho',
    pages:[
      ['Mẻ thép cuối','Thợ máy cần thêm vài phút để đúc xong vành cửa cho tàu Bình Minh.'],
      ['Đoàn quân trở lại','Những vết thương trên lưng bọ khép lại ngay trước mắt Mai.']
    ],
    goal:'Tập trung hỏa lực ở góc cua để hạ từng con trước khi chúng hồi máu.',
    image:new URL('./reactor.png',import.meta.url).href,
    alt:'Lò luyện Tycho',
    ending:'Vành cửa vừa khít. Đèn dẫn đường trên tàu bật sáng.'
  },
  15:{
    place:'Cổng Bình Minh',
    pages:[
      ['Chuyến về nhà','Qua ô cửa mới, Mai nhìn thấy Trái Đất. Trong túi áo cô là một quả cà chua chín đỏ.'],
      ['Vương hậu Nhật thực','Chiếc vương miện tím lại xuất hiện. Lần này, Ong chúa bay ngay phía trên nó.']
    ],
    goal:'Giữ Gatling chặn hai Bọ chớp mỗi 8 giây. Đặt phòng không gần cổng.',
    image:new URL('./home.png',import.meta.url).href,
    alt:'Cổng Bình Minh',
    ending:'Tàu Bình Minh về đến nhà. Mai bổ đôi quả cà chua. Con gái cô ăn một nửa, rồi cẩn thận nhặt từng hạt để dành cho mùa sau.'
  },
} as const;

export function createStory(stage:keyof typeof stories, waves:number, pause:(value:boolean)=>void) {
  const data=stories[stage];
  const dialog=document.createElement('dialog');
  dialog.className='mission-story';
  dialog.setAttribute('aria-label','Cốt truyện · '+data.place);
  dialog.innerHTML=`
    <div class="mission-sky" aria-hidden="true">
      <span>${stage>=5?'MẶT TRĂNG':stage===4?'BÌNH MINH':'SAO HỎA'} &nbsp; / &nbsp; MÀN ${String(stage).padStart(2,'0')}</span>
    </div>
    <article aria-live="polite"><small></small><h2></h2><p></p><aside></aside></article>
    <footer><button type="button">Bỏ qua</button><button type="button">Quay lại</button><button type="button" autofocus>Tiếp theo →</button></footer>`;
  dialog.querySelector('.mission-sky')!.after(languagePicker());
  const [skip,back,next]=dialog.querySelectorAll('button');
  let index=0, resume=false, replay=false, completed=false;
  const draw=()=>{
    const sky=dialog.querySelector<HTMLElement>('.mission-sky')!;
    const image=index===2?data.image:stage>=9?stories[(stage-1) as keyof typeof stories].image:stage===8?stories[7].image:stage===6?new URL('./haven.png',import.meta.url).href:stage>=5?new URL('./luna.png',import.meta.url).href:stage===4?new URL('./reactor.png',import.meta.url).href:stage===3?new URL('./phobos.png',import.meta.url).href:null;
    sky.style.backgroundImage=image?'url("'+image+'")':'';
    sky.classList.toggle('ending-sky',index===2);
    const page=data.pages[index] ?? ['Sau trận chiến',data.ending];
    dialog.querySelector('small')!.textContent=data.place+'  /  '+(index+1)+' trên '+(completed?3:2);
    dialog.querySelector('h2')!.textContent=page[0];
    dialog.querySelector('p')!.textContent=page[1];
    const goal=dialog.querySelector('aside')!;
    goal.hidden=index!==1;
    goal.textContent=waves+' đợt · '+data.goal;
    back.hidden=index===0;
    skip.textContent=replay?'Đóng':'Bỏ qua';
    next.textContent=index<(completed?2:1)?'Tiếp theo →':replay?'Trở lại trận':'Vào trận';
  };
  const close=()=>{
    dialog.close();
    if(resume) pause(false);
    resume=false;
  };
  dialog.oncancel=e=>{e.preventDefault();close();};
  skip.onclick=close;
  back.onclick=()=>{index--;draw();next.focus();};
  next.onclick=()=>{if(index===(completed?2:1)) close(); else {index++;draw();}};
  return {dialog, open(paused:boolean,review=false,won=false){
    if(dialog.open) return;
    index=0; resume=!paused; replay=review; completed=review && won;
    draw();
    if(resume) pause(true);
    dialog.showModal();
  }};
}
