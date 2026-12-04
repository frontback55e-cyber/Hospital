document.addEventListener("DOMContentLoaded", () => {

    const params = new URLSearchParams(window.location.search);

    function preencher(id, parametro, padrao = "") {
        const elemento = document.getElementById(id);

        if (elemento) {
            elemento.value = params.get(parametro) || padrao;
        }
    }

    // IDENTIFICAÇÃO
    preencher("nome", "nome");

    // TRIAGEM
    preencher("sintoma", "sintoma", "Não informado");
    preencher("temperatura", "temperatura", "Não informada");
    preencher("risco", "risco", "Não informado");
    preencher("alergia", "alergia", "Não informada");
    preencher("observacaoTriagem", "observacaoTriagem", "Nenhuma");

    // CONSULTA MÉDICA
    preencher("diagnostico", "diagnostico");

    const medicacao = params.get("medicacao") || "";
    const quantidade = params.get("quantidade") || "";

    document.getElementById("medicacao").value =
        medicacao
            ? medicacao + (quantidade ? " - Quantidade: " + quantidade : "")
            : "Não informada";

    preencher("observacoes", "observacoes");

    // DATA ATUAL
    const hoje = new Date();
    const dataLocal = [
        hoje.getFullYear(),
        String(hoje.getMonth() + 1).padStart(2, "0"),
        String(hoje.getDate()).padStart(2, "0")
    ].join("-");

    document.getElementById("dataAlta").value = dataLocal;

});


// REGISTRAR ALTA NO SISTEMA
async function registrarAlta() {

    const dados = {
        paciente: document.getElementById("nome").value.trim(),
        nome: document.getElementById("nome").value.trim(),

        diagnostico: document.getElementById("diagnostico").value.trim(),

        dataAlta: document.getElementById("dataAlta").value,

        medicacao: document.getElementById("medicacao").value.trim(),

        observacoes: document.getElementById("observacoes").value.trim(),

        sintoma: document.getElementById("sintoma").value,

        temperatura: document.getElementById("temperatura").value,

        risco: document.getElementById("risco").value,

        alergia: document.getElementById("alergia").value,

        observacaoTriagem: document.getElementById("observacaoTriagem").value
    };

    const mensagem = document.getElementById("mensagem");

    if (!dados.paciente) {
        mensagem.textContent = "Paciente não identificado.";
        mensagem.style.display = "block";
        return;
    }

    if (!dados.dataAlta) {
        mensagem.textContent = "Informe a data da alta.";
        mensagem.style.display = "block";
        return;
    }

    try {

        const resposta = await fetch("/alta", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(dados)
        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                resultado.erro || "Não foi possível registrar a alta."
            );
        }

        mensagem.textContent = "✓ Alta registrada com sucesso!";
        mensagem.style.background = "#dcfce7";
        mensagem.style.color = "#166534";
        mensagem.style.display = "block";

    } catch (erro) {

        mensagem.textContent = erro.message;
        mensagem.style.background = "#fee2e2";
        mensagem.style.color = "#991b1b";
        mensagem.style.display = "block";

    }

}


// IMPRIMIR OU SALVAR COMO PDF
function gerarPDF() {

    const nome = document.getElementById("nome").value;

    if (!nome) {
        alert("Não existe paciente identificado nesta ficha.");
        return;
    }

    window.print();

}
