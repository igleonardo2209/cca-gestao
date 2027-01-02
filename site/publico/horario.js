/* Diz se a escola está aberta, pelo horário de Brasília, onde quer que a pessoa esteja. Não conhece feriados. */
window.CCA_ABERTO = (horario, agora = new Date()) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(agora)
      .map((x) => [x.type, x.value]),
  );
  const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  const hora = `${p.hour}:${p.minute}`;
  const turno = horario
    .find((h) => h.dias.includes(dia))
    ?.turnos.find(([de, ate]) => hora >= de && hora < ate);
  return turno ? `Aberto agora, até ${turno[1]}` : 'Fechado agora';
};
