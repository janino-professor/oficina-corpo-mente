// Aguarda todo o HTML ser carregado antes de executar o script
document.addEventListener("DOMContentLoaded", () => {
    
    // 1. LÓGICA DO POPUP DE ALERTA DE FECHAMENTO DE TURMA (16/10)
    const popupOverlay = document.getElementById("popup-overlay");
    const closeX = document.getElementById("popup-close-x");
    const closeBtn = document.getElementById("popup-close-btn");

    function fecharPopup() {
        if (popupOverlay) {
            popupOverlay.classList.remove("active");
        }
    }

    if (popupOverlay) {
        setTimeout(() => {
            popupOverlay.classList.add("active");
        }, 400);

        if (closeX) closeX.addEventListener("click", fecharPopup);
        if (closeBtn) closeBtn.addEventListener("click", fecharPopup);

        popupOverlay.addEventListener("click", (e) => {
            if (e.target === popupOverlay) {
                fecharPopup();
            }
        });
    }

    // 2. CRONÔMETRO REGRESSIVO PARA O DIA 16/10
    const dataAlvo = new Date("2026-10-16T23:59:59").getTime();

    const spanDias = document.getElementById("dias");
    const spanHoras = document.getElementById("horas");
    const spanMinutos = document.getElementById("minutos");
    const spanSegundos = document.getElementById("segundos");

    function atualizarCronometro() {
        const agora = new Date().getTime();
        const distancia = dataAlvo - agora;

        if (distancia < 0) {
            if (spanDias) spanDias.textContent = "00";
            if (spanHoras) spanHoras.textContent = "00";
            if (spanMinutos) spanMinutos.textContent = "00";
            if (spanSegundos) spanSegundos.textContent = "00";
            return;
        }

        const dias = Math.floor(distancia / (1000 * 60 * 60 * 24));
        const horas = Math.floor((distancia % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutos = Math.floor((distancia % (1000 * 60 * 60)) / (1000 * 60));
        const segundos = Math.floor((distancia % (1000 * 60)) / 1000);

        if (spanDias) spanDias.textContent = String(dias).padStart(2, '0');
        if (spanHoras) spanHoras.textContent = String(horas).padStart(2, '0');
        if (spanMinutos) spanMinutos.textContent = String(minutos).padStart(2, '0');
        if (spanSegundos) spanSegundos.textContent = String(segundos).padStart(2, '0');
    }

    if (spanDias || spanHoras || spanMinutos || spanSegundos) {
        setInterval(atualizarCronometro, 1000);
        atualizarCronometro();
    }

    // 3. EFEITO DE REVELAR AO ROLAR A PÁGINA (Scroll Reveal)
    const elementosParaAnimar = document.querySelectorAll('.main-col h2, .main-col p, .card, .dark');

    const observador = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('elemento-visivel');
            }
        });
    }, {
        threshold: 0.15
    });

    elementosParaAnimar.forEach(elemento => {
        // Não esconde os painéis dinâmicos do agendamento
        if (!elemento.classList.contains('etapa-painel')) {
            elemento.classList.add('elemento-escondido');
            observador.observe(elemento);
        }
    });

    // 4. ROLAGEM SUAVE AO CLICAR NOS LINKS DO MENU
    const linksMenu = document.querySelectorAll('nav a');

    linksMenu.forEach(link => {
        link.addEventListener('click', (e) => {
            const targetId = link.getAttribute('href');
            if (targetId && targetId.startsWith('#')) {
                e.preventDefault();
                const targetElement = document.querySelector(targetId);
                if (targetElement) {
                    targetElement.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            }
        });
    });

    // 5. SISTEMA DE AGENDAMENTO COM FIREBASE REALTIME DATABASE
    const opcoesTipoContainer = document.getElementById("opcoes-tipo");
    if (opcoesTipoContainer) {
        (async () => {
            const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js");
            const { getDatabase, ref, get, runTransaction } = await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js");

            const firebaseConfig = {
                apiKey: "AIzaSyAMILBWRbRYKyAiNUuI4-G5w7TyUomn4fM",
                authDomain: "agendamentos-profnino.firebaseapp.com",
                databaseURL: "https://agendamentos-profnino-default-rtdb.firebaseio.com",
                projectId: "agendamentos-profnino",
                storageBucket: "agendamentos-profnino.firebasestorage.app",
                messagingSenderId: "494823139481",
                appId: "1:494823139481:web:12c894435f3614ea4eb008",
                measurementId: "G-6LFQMZ8L3N"
            };

            const app = initializeApp(firebaseConfig);
            const db = getDatabase(app);

            const TIPOS_AGENDAMENTO = {
                apresentacao_trabalho: {
                    id: "apresentacao_trabalho",
                    titulo: "Apresentação de Trabalho",
                    descricao: "Apresentação de projetos e atividades avaliativas.",
                    datasDisponiveis: ["2026-11-30", "2026-12-02", "2026-12-04"]
                }
            };

            const HORARIOS_DISPONIVEIS = ["09:00", "10:00", "11:00", "12:00"];

            let tipoSelecionado = null;
            let dataSelecionadaISO = null;
            let horarioSelecionado = null;
            let mesExibido = 10; // Novembro (0-indexed)
            let anoExibido = 2026;
            let agendamentosCache = {};

            const etapa1 = document.getElementById("etapa-1");
            const etapa2 = document.getElementById("etapa-2");
            const etapa3 = document.getElementById("etapa-3");

            const tipoEscolhidoLabel = document.getElementById("tipo-escolhido-label");
            const resumoTipoData = document.getElementById("resumo-tipo-data");
            const gridDias = document.getElementById("grid-dias");
            const mesAnoTitulo = document.getElementById("mes-ano-titulo");
            const listaHorarios = document.getElementById("lista-horarios");
            const formAgendamento = document.getElementById("form-agendamento");
            const resumoReserva = document.getElementById("resumo-reserva");
            const msgFeedback = document.getElementById("mensagem-feedback");
            const btnConfirmar = formAgendamento ? formAgendamento.querySelector('button[type="submit"]') : null;

            async function carregarAgendamentosNuvem() {
                try {
                    const snapshot = await get(ref(db, "agendamentos"));
                    agendamentosCache = snapshot.exists() ? snapshot.val() : {};
                } catch (erro) {
                    console.error("Erro ao carregar agendamentos do Firebase:", erro);
                    agendamentosCache = {};
                }
            }

            function formatarDataBR(dataISO) {
                const [ano, mes, dia] = dataISO.split("-");
                return `${dia}/${mes}/${ano}`;
            }

            function obterStatusData(tipoId, dataISO) {
                const chave = `${tipoId}__${dataISO}`;
                const ocupados = agendamentosCache[chave] ? Object.keys(agendamentosCache[chave]).length : 0;
                const totalHorarios = HORARIOS_DISPONIVEIS.length;

                if (ocupados >= totalHorarios) {
                    return { status: "bloqueada", texto: "Bloqueada (Lotada)" };
                }
                if (ocupados > 0) {
                    const livres = totalHorarios - ocupados;
                    return { status: "parcial", texto: `${livres} ${livres === 1 ? "vaga livre" : "vagas livres"}` };
                }
                return { status: "livre", texto: "Disponível" };
            }

            function atualizarStepper(etapaAtiva) {
                document.querySelectorAll(".step-item").forEach(item => {
                    const num = Number(item.dataset.stepIndicator);
                    item.classList.remove("ativo", "concluido");
                    if (num < etapaAtiva) {
                        item.classList.add("concluido");
                    } else if (num === etapaAtiva) {
                        item.classList.add("ativo");
                    }
                });
            }

            function irParaEtapa(numeroEtapa) {
                etapa1.classList.add("escondido");
                etapa2.classList.add("escondido");
                etapa3.classList.add("escondido");

                if (numeroEtapa === 1) etapa1.classList.remove("escondido");
                if (numeroEtapa === 2) etapa2.classList.remove("escondido");
                if (numeroEtapa === 3) etapa3.classList.remove("escondido");

                atualizarStepper(numeroEtapa);
            }

            function renderizarTipos() {
                opcoesTipoContainer.innerHTML = "";
                Object.values(TIPOS_AGENDAMENTO).forEach(tipo => {
                    const badgesDatas = tipo.datasDisponiveis.map(dataISO => {
                        const info = obterStatusData(tipo.id, dataISO);
                        return `<span class="data-status-badge ${info.status}">${formatarDataBR(dataISO)} — ${info.texto}</span>`;
                    }).join("");

                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.className = "tipo-card-btn";
                    btn.innerHTML = `
                        <span class="tipo-card-titulo">${tipo.titulo}</span>
                        <span class="tipo-card-desc">${tipo.descricao}</span>
                        <div class="datas-status-lista">${badgesDatas}</div>
                    `;
                    btn.addEventListener("click", () => escolherTipo(tipo.id));
                    opcoesTipoContainer.appendChild(btn);
                });
            }

            async function escolherTipo(tipoId) {
                tipoSelecionado = TIPOS_AGENDAMENTO[tipoId];
                dataSelecionadaISO = null;
                horarioSelecionado = null;
                msgFeedback.style.display = "none";

                tipoEscolhidoLabel.textContent = tipoSelecionado.titulo;

                if (tipoSelecionado.datasDisponiveis.length > 0) {
                    const [ano, mes] = tipoSelecionado.datasDisponiveis[0].split("-").map(Number);
                    anoExibido = ano;
                    mesExibido = mes - 1;
                }

                await carregarAgendamentosNuvem();
                renderizarCalendario();
                irParaEtapa(2);
            }

            function renderizarCalendario() {
                if (!tipoSelecionado) return;

                gridDias.innerHTML = "";
                const primeiroDiaMes = new Date(anoExibido, mesExibido, 1).getDay();
                const totalDiasMes = new Date(anoExibido, mesExibido + 1, 0).getDate();

                const nomeMes = new Date(anoExibido, mesExibido).toLocaleDateString("pt-BR", {
                    month: "long",
                    year: "numeric"
                });
                mesAnoTitulo.textContent = nomeMes;

                for (let i = 0; i < primeiroDiaMes; i++) {
                    const vazio = document.createElement("div");
                    vazio.classList.add("dia-vazio");
                    gridDias.appendChild(vazio);
                }

                for (let dia = 1; dia <= totalDiasMes; dia++) {
                    const dataISO = `${anoExibido}-${String(mesExibido + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
                    const btnDia = document.createElement("button");
                    btnDia.type = "button";
                    btnDia.textContent = dia;
                    btnDia.classList.add("dia-btn");

                    const estaPermitida = tipoSelecionado.datasDisponiveis.includes(dataISO);

                    if (estaPermitida) {
                        const chave = `${tipoSelecionado.id}__${dataISO}`;
                        const ocupados = agendamentosCache[chave] ? Object.keys(agendamentosCache[chave]).length : 0;
                        const diaLotado = ocupados >= HORARIOS_DISPONIVEIS.length;

                        if (diaLotado) {
                            btnDia.disabled = true;
                            btnDia.classList.add("lotado");
                            btnDia.title = "Todos os horários deste dia já foram preenchidos";
                        } else {
                            btnDia.classList.add("permitido");
                            if (dataSelecionadaISO === dataISO) {
                                btnDia.classList.add("selecionado");
                            }
                            btnDia.addEventListener("click", () => escolherData(dataISO));
                        }
                    } else {
                        btnDia.disabled = true;
                    }

                    gridDias.appendChild(btnDia);
                }
            }

            async function escolherData(dataISO) {
                dataSelecionadaISO = dataISO;
                horarioSelecionado = null;
                formAgendamento.classList.add("escondido");
                msgFeedback.style.display = "none";

                await carregarAgendamentosNuvem();
                renderizarCalendario();
                renderizarHorarios();

                resumoTipoData.textContent = `${tipoSelecionado.titulo} • ${formatarDataBR(dataISO)}`;
                irParaEtapa(3);
            }

            function renderizarHorarios() {
                listaHorarios.innerHTML = "";
                const chave = `${tipoSelecionado.id}__${dataSelecionadaISO}`;
                const ocupados = agendamentosCache[chave] || {};

                HORARIOS_DISPONIVEIS.forEach(horario => {
                    const btnHorario = document.createElement("button");
                    btnHorario.type = "button";
                    btnHorario.className = "slot-horario";

                    if (ocupados[horario]) {
                        btnHorario.disabled = true;
                        btnHorario.innerHTML = `${horario}<br><small>🔒 Reservado</small>`;
                    } else {
                        btnHorario.textContent = horario;
                        if (horarioSelecionado === horario) {
                            btnHorario.classList.add("ativo");
                        }
                        btnHorario.addEventListener("click", () => escolherHorario(btnHorario, horario));
                    }

                    listaHorarios.appendChild(btnHorario);
                });
            }

            function escolherHorario(botaoClicado, horario) {
                document.querySelectorAll(".slot-horario").forEach(b => b.classList.remove("ativo"));
                botaoClicado.classList.add("ativo");

                horarioSelecionado = horario;
                resumoReserva.textContent = `${formatarDataBR(dataSelecionadaISO)} às ${horario}`;
                formAgendamento.classList.remove("escondido");
                msgFeedback.style.display = "none";
            }

            formAgendamento.addEventListener("submit", async (e) => {
                e.preventDefault();
                if (!tipoSelecionado || !dataSelecionadaISO || !horarioSelecionado) return;

                const chave = `${tipoSelecionado.id}__${dataSelecionadaISO}`;
                const slotRef = ref(db, `agendamentos/${chave}/${horarioSelecionado}`);

                const dadosAluno = {
                    nome: document.getElementById("nome-aluno").value.trim(),
                    turma: document.getElementById("turma-aluno").value.trim(),
                    email: document.getElementById("email-aluno").value.trim(),
                    tipo: tipoSelecionado.titulo,
                    dataAgendada: formatarDataBR(dataSelecionadaISO),
                    horario: horarioSelecionado,
                    agendadoEm: new Date().toLocaleString("pt-BR")
                };

                if (btnConfirmar) {
                    btnConfirmar.disabled = true;
                    btnConfirmar.textContent = "Salvando...";
                }

                try {
                    const resultado = await runTransaction(slotRef, (valorAtual) => {
                        if (valorAtual !== null) {
                            return; // Aborta se outro aluno já reservou esse horário
                        }
                        return dadosAluno;
                    });

                    await carregarAgendamentosNuvem();

                    if (!resultado.committed) {
                        alert("Este horário acabou de ser reservado por outra pessoa. Escolha outro horário disponível.");
                        horarioSelecionado = null;
                        formAgendamento.classList.add("escondido");
                        renderizarTipos();
                        renderizarCalendario();
                        renderizarHorarios();
                        return;
                    }

                    const dataConfirmada = formatarDataBR(dataSelecionadaISO);
                    const horaConfirmada = horarioSelecionado;
                    const tipoConfirmado = tipoSelecionado.titulo;

                    horarioSelecionado = null;
                    formAgendamento.reset();
                    formAgendamento.classList.add("escondido");

                    renderizarTipos();
                    renderizarCalendario();
                    renderizarHorarios();

                    msgFeedback.textContent = `✅ Agendamento confirmado para ${dadosAluno.nome} (${tipoConfirmado}) em ${dataConfirmada} às ${horaConfirmada}. O horário foi bloqueado para todos os alunos.`;
                    msgFeedback.className = "mensagem-feedback sucesso";
                    msgFeedback.style.display = "block";
                } catch (erro) {
                    console.error("Erro ao salvar no Firebase:", erro);
                    alert("Não foi possível concluir o agendamento. Tente novamente.");
                } finally {
                    if (btnConfirmar) {
                        btnConfirmar.disabled = false;
                        btnConfirmar.textContent = "Confirmar Agendamento";
                    }
                }
            });

            document.getElementById("btn-voltar-etapa-1").addEventListener("click", async () => {
                msgFeedback.style.display = "none";
                await carregarAgendamentosNuvem();
                renderizarTipos();
                irParaEtapa(1);
            });

            document.getElementById("btn-voltar-etapa-2").addEventListener("click", async () => {
                horarioSelecionado = null;
                formAgendamento.classList.add("escondido");
                msgFeedback.style.display = "none";
                await carregarAgendamentosNuvem();
                renderizarCalendario();
                irParaEtapa(2);
            });

            document.getElementById("btn-cancelar-horario").addEventListener("click", () => {
                horarioSelecionado = null;
                formAgendamento.classList.add("escondido");
                document.querySelectorAll(".slot-horario").forEach(b => b.classList.remove("ativo"));
            });

            document.getElementById("btn-mes-anterior").addEventListener("click", () => {
                mesExibido--;
                if (mesExibido < 0) {
                    mesExibido = 11;
                    anoExibido--;
                }
                renderizarCalendario();
            });

            document.getElementById("btn-proximo-mes").addEventListener("click", () => {
                mesExibido++;
                if (mesExibido > 11) {
                    mesExibido = 0;
                    anoExibido++;
                }
                renderizarCalendario();
            });

            await carregarAgendamentosNuvem();
            renderizarTipos();
            atualizarStepper(1);
        })();
    }
});