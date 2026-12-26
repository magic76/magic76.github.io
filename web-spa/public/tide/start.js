import('./room.js'+new URL(import.meta.url).search).catch(error=>{
  console.error(error);
  const message=document.querySelector('#error') || document.body.appendChild(document.createElement('div'));
  message.id='error';
  message.style.zIndex='2';
  message.textContent='咖啡館載入失敗，請重新整理再試一次。';
  document.querySelector('footer').remove();
});
