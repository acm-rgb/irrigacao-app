document.addEventListener('DOMContentLoaded', () => {
    // 🔐 Sanitização básica de inputs numéricos
    const safeFloat = (val, min, max, fallback = null) => {
        const num = parseFloat(val);
        if (isNaN(num) || num < min || num > max) return fallback;
        return num;
    };

    // 📌 Elementos do DOM
    const form = document.getElementById('form-irrigacao');
    const resultadoSection = document.getElementById('resultado');
    const msgResultado = document.getElementById('msg-resultado');
    const listaHistorico = document.getElementById('lista-historico');
    
    // Botões de Ação
    const btnLimpar = document.getElementById('limpar-historico');
    const btnExportarCSV = document.getElementById('exportar-csv');
    const btnExportarPDF = document.getElementById('exportar-pdf');

    // Inicialização
    renderizarHistorico();
    renderizarGrafico();

    // 📝 Evento: Submit do Formulário
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        msgResultado.textContent = '⏳ Buscando dados climáticos...';
        resultadoSection.classList.remove('hidden');
        msgResultado.style.color = '#666';

        try {
            // 1️⃣ Coleta e valida dados
            const dados = {
                lat: safeFloat(document.getElementById('lat').value, -90, 90),
                lon: safeFloat(document.getElementById('lon').value, -180, 180),
                kc: safeFloat(document.getElementById('kc').value, 0.1, 2.0),
                area: safeFloat(document.getElementById('area').value, 1, 100000),
                solo: safeFloat(document.getElementById('solo').value, 10, 300),
            };

            if (Object.values(dados).includes(null)) {
                throw new Error('Verifique os valores preenchidos.');
            }

            // 2️⃣ Busca clima na Open-Meteo
            const clima = await buscarClimaOpenMeteo(dados.lat, dados.lon);

            // 3️⃣ Cálculo aprimorado
            const resultado = calcularIrrigacao({ ...dados, ...clima });

            // 4️⃣ Exibe resultado
            exibirResultado(resultado, dados.area);

            // 5️⃣ Salva histórico
            salvarNoHistorico({
                kc: dados.kc,
                area: dados.area,
                solo: dados.solo,
                temperatura: clima.temperatura,
                precipitacao: clima.precipitacao,
                umidade: clima.umidade,
                precisaIrrigar: resultado.precisa,
                volumeLitros: resultado.volume
            });

            form.reset();
        } catch (erro) {
            console.error('Erro no cálculo:', erro);
            msgResultado.textContent = `⚠️ ${erro.message || 'Erro ao processar dados.'}`;
            msgResultado.style.color = 'var(--erro)';
        }
    });

    // 🗑️ Evento: Limpar Histórico
    btnLimpar.addEventListener('click', () => {
        if (confirm('Apagar todo o histórico local?')) {
            localStorage.removeItem('historicoIrrigacao');
            renderizarHistorico();
            renderizarGrafico();
            msgResultado.textContent = '';
            resultadoSection.classList.add('hidden');
        }
    });

    // 📊 Evento: Exportar CSV
    btnExportarCSV.addEventListener('click', () => {
        const historico = JSON.parse(localStorage.getItem('historicoIrrigacao') || '[]');
        if (historico.length === 0) return alert('Histórico vazio.');
        
        const cabecalho = 'Data,Temp(°C),Precip(mm),Umidade(%),Solo(mm),Kc,Area(m²),Irrigar?,Volume(L)';
        const linhas = historico.map(r => 
            `${r.data},${r.temperatura},${r.precipitacao},${r.umidade},${r.solo},${r.kc},${r.area},${r.precisaIrrigar ? 'Sim' : 'Não'},${r.volumeLitros}`
        ).join('\n');
        
        const blob = new Blob(['\uFEFF' + cabecalho + '\n' + linhas], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `historico-irrigacao-${new Date().toISOString().slice(0,10)}.csv`;
        link.click();
    });

    // 📄 Evento: Exportar PDF (Com correção do gráfico)
    btnExportarPDF.addEventListener('click', () => {
        const historico = JSON.parse(localStorage.getItem('historicoIrrigacao') || '[]');
        if (historico.length === 0) {
            return alert('Histórico vazio. Faça alguns cálculos primeiro.');
        }

        const canvas = document.getElementById('grafico-historico');
        const container = document.getElementById('grafico-historico-container');

        // 1. Converte o gráfico atual em imagem Base64
        const imgData = canvas.toDataURL('image/png');
        
        // 2. Cria uma imagem temporária para substituir o canvas na impressão
        const img = document.createElement('img');
        img.src = imgData;
        img.style.width = '100%';
        img.style.height = 'auto';
        img.id = 'grafico-print-temp';

        // 3. Substitui o canvas pela imagem
        canvas.style.display = 'none';
        container.appendChild(img);

        // 4. Abre a impressão
        window.print();

        // 5. Restaura o canvas original após a impressão
        setTimeout(() => {
            img.remove();
            canvas.style.display = 'block';
        }, 1000);
    });

    // --- FUNÇÕES AUXILIARES ---

    // 🌤️ Busca clima na Open-Meteo
    async function buscarClimaOpenMeteo(lat, lon) {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,rain&daily=temperature_2m_max,temperature_2m_min&timezone=auto`;
        const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
        if (!res.ok) throw new Error('Não foi possível obter dados climáticos.');
        const data = await res.json();
        return {
            temperatura: data.current.temperature_2m,
            umidade: data.current.relative_humidity_2m,
            precipitacao: data.current.rain || 0,
            tmax: data.daily.temperature_2m_max[0],
            tmin: data.daily.temperature_2m_min[0]
        };
    }

    // 🧮 Cálculo de Irrigação (Hargreaves-Samani)
    function calcularIrrigacao(d) {
        const ra = calcularRadiacaoExtraterrestre(d.lat, new Date());
        const et0 = 0.0023 * (d.temperatura + 17.8) * Math.sqrt(Math.max(0, d.tmax - d.tmin)) * ra;
        const necessidadeMm = et0 * d.kc;
        
        const fatorUmidade = 1 - (d.umidade / 100) * 0.3;
        const precipEfetiva = d.precipitacao * fatorUmidade;
        
        const deficitDiario = Math.max(0, necessidadeMm - precipEfetiva);
        
        // Lâmina com margem de segurança baseada no solo
        const laminaIrrigacao = deficitDiario > 0 ? deficitDiario * (1 + d.solo / 200) : 0;
        
        const volume = Math.round(laminaIrrigacao * d.area);
        const precisa = laminaIrrigacao > 0.5;

        return {
            precisa,
            volume,
            et0: et0.toFixed(2),
            deficit: deficitDiario.toFixed(2),
            lamina: laminaIrrigacao.toFixed(2),
            mensagem: precisa
                ? `✅ Irrigar: ~${volume}L para ${d.area}m² (lâmina: ${laminaIrrigacao.toFixed(1)}mm)`
                : `🌧️ Solo com água suficiente. Não irrigar.`
        };
    }

    // 🌍 Radiação Extraterrestre
    function calcularRadiacaoExtraterrestre(lat, data) {
        const diaAno = Math.floor((data - new Date(data.getFullYear(), 0, 0)) / 86400000);
        const dr = 1 + 0.033 * Math.cos((2 * Math.PI / 365) * diaAno);
        const phi = lat * Math.PI / 180;
        const decl = 0.409 * Math.sin((2 * Math.PI / 365) * diaAno - 1.39);
        return 35 * dr * (1 + 0.1 * Math.abs(Math.sin(phi + decl)));
    }

    // 🖥️ Exibição de Resultado
    function exibirResultado(res, area) {
        msgResultado.innerHTML = `${res.mensagem}<br><small style="color:#666">ET0: ${res.et0} mm/dia | Déficit: ${res.deficit} mm</small>`;
        msgResultado.style.color = res.precisa ? 'var(--verde)' : 'var(--info)';
    }

    // 💾 Salvar no Histórico
    function salvarNoHistorico(registro) {
        registro.timestamp = Date.now();
        registro.data = new Date().toLocaleString('pt-BR');
        
        const historico = JSON.parse(localStorage.getItem('historicoIrrigacao') || '[]');
        historico.unshift(registro);
        if (historico.length > 50) historico.pop();
        
        localStorage.setItem('historicoIrrigacao', JSON.stringify(historico));
        renderizarHistorico();
        renderizarGrafico();
    }

    // 📜 Renderizar Lista de Histórico
    function renderizarHistorico() {
        const historico = JSON.parse(localStorage.getItem('historicoIrrigacao') || '[]');
        listaHistorico.innerHTML = historico.length === 0
            ? '<li style="color:#888">Nenhum cálculo registrado.</li>'
            : historico.map(r => 
                `<li>${r.data} | ${r.temperatura}°C | ${r.precipitacao}mm | U:${r.umidade}% | Solo:${r.solo}mm | Kc:${r.kc} → ${r.precisaIrrigar ? `Irrigar (${r.volumeLitros}L)` : 'OK'}</li>`
              ).join('');
    }

    // 📊 Renderizar Gráfico
    function renderizarGrafico() {
        const canvas = document.getElementById('grafico-historico');
        const historico = JSON.parse(localStorage.getItem('historicoIrrigacao') || '[]');

        // Se não houver dados, limpa o gráfico
        if (historico.length === 0) {
            if (window.meuGrafico) {
                window.meuGrafico.destroy();
                window.meuGrafico = null;
            }
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            return;
        }

        // Ordena por timestamp (mais antigo primeiro)
        const dadosOrdenados = [...historico].sort((a, b) => a.timestamp - b.timestamp);
        
        const rotulos = dadosOrdenados.map(r => r.data);
        const volumes = dadosOrdenados.map(r => r.precisaIrrigar ? r.volumeLitros : 0);
        const temperaturas = dadosOrdenados.map(r => r.temperatura);

        // Destrói gráfico anterior se existir
        if (window.meuGrafico) {
            window.meuGrafico.destroy();
        }

        // Cria novo gráfico
        window.meuGrafico = new Chart(canvas, {
            type: 'line',
            data: {
                labels: rotulos,
                datasets: [
                    {
                        label: 'Volume (L)',
                        data: volumes,
                        borderColor: '#2c5f2d',
                        backgroundColor: 'rgba(44, 95, 45, 0.15)',
                        fill: true,
                        tension: 0.3,
                        yAxisID: 'y',
                        pointRadius: 5,
                        pointHoverRadius: 7
                    },
                    {
                        label: 'Temperatura (°C)',
                        data: temperaturas,
                        borderColor: '#e67e22',
                        backgroundColor: 'rgba(230, 126, 34, 0.1)',
                        fill: false,
                        tension: 0.3,
                        yAxisID: 'y1',
                        borderDash: [5, 5],
                        pointRadius: 3
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'top', labels: { font: { size: 12 } } },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}`
                        }
                    }
                },
                scales: {
                    y: {
                        type: 'linear',
                        position: 'left',
                        title: { display: true, text: 'Volume (litros)' },
                        beginAtZero: true
                    },
                    y1: {
                        type: 'linear',
                        position: 'right',
                        title: { display: true, text: 'Temperatura (°C)' },
                        grid: { drawOnChartArea: false }
                    },
                    x: {
                        title: { display: true, text: 'Data/Hora' },
                        ticks: { maxRotation: 45, minRotation: 45, maxTicksLimit: 10 }
                    }
                }
            }
        });
    }
});