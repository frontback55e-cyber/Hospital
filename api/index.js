const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

app.use(express.static(path.join(__dirname, "../frontend")));

// ======================================
// BANCO DE DADOS
// ======================================

const DB_CANDIDATOS = [
  path.resolve(__dirname, "../backend/db.json"),
  path.resolve(__dirname, "../db.json"),
  path.resolve(__dirname, "db.json")
];

const DB_FILE = DB_CANDIDATOS.find(arquivo => fs.existsSync(arquivo)) || DB_CANDIDATOS[0];

console.log("BANCO DE DADOS EM USO:", DB_FILE);

function separarJSONsConcatenados(texto) {
  const partes = [];
  let inicio = -1;
  let profundidade = 0;
  let emString = false;
  let escape = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];

    if (emString) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') emString = false;
      continue;
    }

    if (c === '"') {
      emString = true;
      continue;
    }

    if (c === '{') {
      if (profundidade === 0) inicio = i;
      profundidade++;
    } else if (c === '}') {
      profundidade--;

      if (profundidade === 0 && inicio !== -1) {
        partes.push(JSON.parse(texto.slice(inicio, i + 1)));
        inicio = -1;
      }

      if (profundidade < 0) {
        throw new Error("Estrutura JSON inválida.");
      }
    }
  }

  if (profundidade !== 0 || emString || partes.length === 0) {
    throw new Error("Não foi possível recuperar o conteúdo do db.json.");
  }

  return partes;
}

function mesclarBancos(partes) {
  const resultado = {};

  for (const parte of partes) {
    for (const [chave, valor] of Object.entries(parte)) {
      if (Array.isArray(valor)) {
        if (!Array.isArray(resultado[chave])) resultado[chave] = [];

        for (const item of valor) {
          const chaveItem = item && typeof item === "object"
            ? (item.id != null
              ? `id:${item.id}`
              : item.usuario
                ? `usuario:${String(item.usuario).trim().toLowerCase()}`
                : item.nome
                  ? `nome:${String(item.nome).trim().toLowerCase()}`
                  : null)
            : null;

          if (chaveItem) {
            const pos = resultado[chave].findIndex(atual => {
              if (!atual || typeof atual !== "object") return false;

              const atualKey = atual.id != null
                ? `id:${atual.id}`
                : atual.usuario
                  ? `usuario:${String(atual.usuario).trim().toLowerCase()}`
                  : atual.nome
                    ? `nome:${String(atual.nome).trim().toLowerCase()}`
                    : null;

              return atualKey === chaveItem;
            });

            if (pos >= 0) {
              resultado[chave][pos] = {
                ...resultado[chave][pos],
                ...item
              };
            } else {
              resultado[chave].push(item);
            }
          } else {
            resultado[chave].push(item);
          }
        }
      } else if (valor !== null && valor !== undefined) {
        resultado[chave] = valor;
      } else if (!(chave in resultado)) {
        resultado[chave] = valor;
      }
    }
  }

  return resultado;
}

function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    throw new Error("Arquivo db.json não encontrado em: " + DB_FILE);
  }

  const texto = fs.readFileSync(DB_FILE, "utf8");
  let data;

  try {
    data = JSON.parse(texto);
  } catch (erroJSON) {
    try {
      const partes = separarJSONsConcatenados(texto);
      data = mesclarBancos(partes);

      fs.writeFileSync(
        DB_FILE,
        JSON.stringify(data, null, 2),
        "utf8"
      );

      console.log(`db.json recuperado: ${partes.length} blocos JSON unidos.`);
    } catch (erroRecuperacao) {
      console.error("Erro ao recuperar db.json:", erroRecuperacao);
      throw erroJSON;
    }
  }

  return {
    ...data,
    usuarios: Array.isArray(data.usuarios) ? data.usuarios : [],
    pacientes: Array.isArray(data.pacientes) ? data.pacientes : [],
    triagens: Array.isArray(data.triagens) ? data.triagens : [],
    consultas: Array.isArray(data.consultas) ? data.consultas : [],
    tvAtual: data.tvAtual || null,
    tvHistorico: Array.isArray(data.tvHistorico) ? data.tvHistorico : [],
    estoque: Array.isArray(data.estoque) ? data.estoque : [],
    entradas: Array.isArray(data.entradas) ? data.entradas : []
  };
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

// ======================================
// USUÁRIOS
// ======================================

app.get("/usuarios", (req, res) => {
  try {
    const db = readDB();

    res.json(db.usuarios.map(u => ({
      id: u.id,
      usuario: u.usuario,
      tipo: u.tipo
    })));
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao buscar usuários" });
  }
});

app.post("/usuarios", (req, res) => {
  try {
    const db = readDB();
    const b = req.body || {};

    const usuario = String(b.usuario || "").trim();
    const senha = String(b.senha || "");
    const tipo = String(b.tipo || "").trim();

    if (!usuario || !senha || !tipo) {
      return res.status(400).json({ erro: "Preencha todos os campos." });
    }

    if (db.usuarios.some(u =>
      String(u.usuario || "").trim().toLowerCase() === usuario.toLowerCase()
    )) {
      return res.status(409).json({ erro: "Esse usuário já está cadastrado." });
    }

    const novoUsuario = {
      id: Date.now(),
      usuario,
      senha,
      tipo,
      createdAt: new Date().toISOString()
    };

    db.usuarios.push(novoUsuario);
    writeDB(db);

    res.status(201).json({
      sucesso: true,
      mensagem: "Usuário cadastrado com sucesso!",
      usuario: {
        id: novoUsuario.id,
        usuario: novoUsuario.usuario,
        tipo: novoUsuario.tipo
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao cadastrar usuário." });
  }
});

app.delete("/usuarios/:id", (req, res) => {
  try {
    const db = readDB();
    const antes = db.usuarios.length;

    db.usuarios = db.usuarios.filter(u =>
      String(u.id) !== String(req.params.id)
    );

    if (db.usuarios.length === antes) {
      return res.status(404).json({ sucesso: false, erro: "Usuário não encontrado." });
    }

    writeDB(db);
    res.json({ sucesso: true, mensagem: "Usuário excluído com sucesso!" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ sucesso: false, erro: "Erro ao excluir usuário." });
  }
});

// ======================================
// ROTAS INICIAIS E LOGIN
// ======================================

app.get("/", (req, res) => {
  res.send("Sistema Hospitalar funcionando!");
});

app.get("/health", (req, res) => {
  res.json({ sucesso: true, mensagem: "Servidor funcionando!" });
});

app.post("/login", (req, res) => {
  try {
    const db = readDB();

    const usuario = String(req.body.usuario || "").trim();
    const senha = String(req.body.senha || "");

    const user = db.usuarios.find(u =>
      String(u.usuario || "").trim() === usuario &&
      String(u.senha || "") === senha
    );

    if (!user) {
      return res.status(401).json({ erro: "Login inválido" });
    }

    res.json({ usuario: user.usuario, tipo: user.tipo });
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro interno ao realizar login" });
  }
});

// ======================================
// ATENDIMENTO
// ======================================

app.post("/atendimento", (req, res) => {
  try {
    const db = readDB();

    const paciente = {
      id: Date.now(),
      nome: req.body.nome,
      cpf: req.body.cpf,
      tipo: req.body.tipo,
      status: "triagem",
      createdAt: new Date()
    };

    db.pacientes.push(paciente);
    writeDB(db);

    res.json(paciente);
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao cadastrar paciente" });
  }
});

// ======================================
// TRIAGEM
// ======================================

app.post("/triagem", (req, res) => {
  try {
    const db = readDB();

    let risco = req.body.risco;
    const temperatura = Number(req.body.temperatura);

    if (temperatura >= 39) risco = "vermelho";
    else if (temperatura >= 38) risco = "amarelo";
    else if (!risco) risco = "verde";

    const triagem = {
      id: Date.now(),
      nome: req.body.nome,
      sintoma: req.body.sintoma,
      temperatura: req.body.temperatura,
      alergia: req.body.alergia,
      observacao: req.body.observacao,
      risco,
      status: "aguardando_medico",
      createdAt: new Date()
    };

    db.triagens.push(triagem);
    writeDB(db);

    res.json(triagem);
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao registrar triagem" });
  }
});

app.get("/triagens", (req, res) => {
  try {
    res.json(readDB().triagens);
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao buscar triagens" });
  }
});

app.delete("/triagens/:id", (req, res) => {
  try {
    const db = readDB();

    db.triagens = db.triagens.filter(t =>
      Number(t.id) !== Number(req.params.id)
    );

    writeDB(db);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao excluir triagem" });
  }
});

// ======================================
// MEDICAMENTOS
// ======================================

app.get("/lista-medicacoes", (req, res) => {
  res.json([
    "Dipirona",
    "Paracetamol",
    "Ibuprofeno",
    "Amoxicilina",
    "Azitromicina",
    "Loratadina",
    "Omeprazol",
    "Buscopan",
    "Dramin",
    "Soro fisiológico"
  ]);
});

function baixarEstoque(db, nomeMedicacao, quantidade) {
  if (!nomeMedicacao) return null;

  const qtd = Number(quantidade || 1);

  const item = db.estoque.find(x =>
    String(x.nome || "").trim().toLowerCase() ===
    String(nomeMedicacao).trim().toLowerCase()
  );

  if (!item) return null;

  item.quantidade = Math.max(
    0,
    Number(item.quantidade || 0) - qtd
  );

  return item;
}

app.post("/consulta", (req, res) => {
  try {
    const db = readDB();
    const quantidade = Number(req.body.quantidade || 1);

    const consulta = {
      id: Date.now(),
      paciente: req.body.paciente,
      diagnostico: req.body.diagnostico,
      medicacao: req.body.medicacao,
      quantidade,
      obs: req.body.obs,
      createdAt: new Date()
    };

    db.consultas.push(consulta);

    const itemBaixado = baixarEstoque(db, req.body.medicacao, quantidade);

    writeDB(db);

    res.json({
      consulta,
      estoqueAtual: itemBaixado ? itemBaixado.quantidade : 0,
      unidade: itemBaixado ? itemBaixado.unidade : "unidades",
      mensagem: itemBaixado
        ? `Baixado ${quantidade} ${itemBaixado.unidade}. Restam ${itemBaixado.quantidade}.`
        : "Consulta salva, medicamento não encontrado no estoque."
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao registrar consulta" });
  }
});

// ======================================
// ALTA
// ======================================

app.post("/alta", (req, res) => {
  try {
    const db = readDB();
    const nomePaciente = String(req.body.paciente || "").trim();

    let itemBaixado = null;

    if (req.body.medicacao) {
      itemBaixado = baixarEstoque(
        db,
        req.body.medicacao,
        Number(req.body.quantidade || 1)
      );
    }

    const triagem = db.triagens.find(t =>
      String(t.nome || "").trim().toLowerCase() === nomePaciente.toLowerCase()
    );

    if (triagem) triagem.status = "alta";

    writeDB(db);

    res.json({
      ok: true,
      paciente: nomePaciente,
      estoqueAtual: itemBaixado ? itemBaixado.quantidade : null
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao registrar alta" });
  }
});

app.get("/medicacoes", (req, res) => {
  try {
    res.json(readDB().consultas);
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao buscar medicações" });
  }
});

// ======================================
// TELÃO
// ======================================

app.post("/tv/chamar", (req, res) => {
  try {
    const db = readDB();
    const b = req.body || {};

    const chamada = {
      id: Date.now(),
      paciente: String(b.paciente || b.nome || b.nomePaciente || "").trim(),
      localTipo: String(b.localTipo || b.tipo || "GUICHÊ").trim(),
      localNumero: String(b.localNumero || b.guiche || b.numero || b.local || "").trim(),
      data: new Date().toISOString()
    };

    if (!chamada.paciente || !chamada.localNumero) {
      return res.status(400).json({ erro: "Informe paciente e guichê.", recebido: b });
    }

    db.tvAtual = chamada;
    db.tvHistorico = [chamada, ...(db.tvHistorico || [])].slice(0, 20);

    writeDB(db);

    res.json({ mensagem: "Paciente enviado!", chamada });
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao chamar paciente" });
  }
});

app.get("/tv/chamada", (req, res) => {
  try {
    const db = readDB();
    res.json({
      chamada: db.tvAtual || null,
      historico: db.tvHistorico || []
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao buscar chamada" });
  }
});

// ======================================
// ESTOQUE / ALMOXARIFADO
// ======================================

app.get("/estoque", (req, res) => {
  try {
    res.json(readDB().estoque);
  } catch (error) {
    console.error("Erro ao buscar estoque:", error);
    res.status(500).json({ erro: "Erro ao buscar estoque" });
  }
});

app.post("/estoque", (req, res) => {
  try {
    const db = readDB();
    const b = req.body || {};

    const nome = String(b.nome || b.medicamento || "").trim();
    const quantidade = Number(b.quantidade ?? b.quantidadeInicial ?? 0);

    if (!nome) {
      return res.status(400).json({ sucesso: false, erro: "Informe o nome do medicamento." });
    }

    if (!Number.isFinite(quantidade) || quantidade < 0) {
      return res.status(400).json({ sucesso: false, erro: "Quantidade inválida." });
    }

    const medicamento = {
      id: Date.now(),
      nome,
      quantidade,
      unidade: String(b.unidade || "Comprimidos"),
      categoria: String(b.categoria || ""),
      createdAt: new Date().toISOString()
    };

    db.estoque.push(medicamento);
    writeDB(db);

    res.status(201).json({
      sucesso: true,
      mensagem: "Medicamento cadastrado com sucesso!",
      medicamento
    });
  } catch (error) {
    console.error("Erro ao cadastrar medicamento:", error);
    res.status(500).json({ sucesso: false, erro: "Erro ao cadastrar medicamento." });
  }
});

app.put("/estoque/:id", (req, res) => {
  try {
    const db = readDB();
    const id = Number(req.params.id);

    const medicamento = db.estoque.find(x => Number(x.id) === id);

    if (!medicamento) {
      return res.status(404).json({ sucesso: false, erro: "Medicamento não encontrado." });
    }

    if (req.body.quantidade !== undefined) {
      const quantidade = Number(req.body.quantidade);
      if (!Number.isFinite(quantidade) || quantidade < 0) {
        return res.status(400).json({ sucesso: false, erro: "Quantidade inválida." });
      }
      medicamento.quantidade = quantidade;
    }

    if (req.body.nome !== undefined) medicamento.nome = String(req.body.nome).trim();
    if (req.body.unidade !== undefined) medicamento.unidade = String(req.body.unidade);
    if (req.body.categoria !== undefined) medicamento.categoria = String(req.body.categoria);

    writeDB(db);
    res.json({ sucesso: true, medicamento });
  } catch (error) {
    console.error("Erro ao atualizar medicamento:", error);
    res.status(500).json({ sucesso: false, erro: "Erro ao atualizar medicamento." });
  }
});

app.patch("/estoque/:id", (req, res) => {
  try {
    const db = readDB();
    const medicamento = db.estoque.find(x => Number(x.id) === Number(req.params.id));

    if (!medicamento) {
      return res.status(404).json({ sucesso: false, erro: "Medicamento não encontrado." });
    }

    if (req.body.quantidade !== undefined) {
      const quantidade = Number(req.body.quantidade);
      if (!Number.isFinite(quantidade) || quantidade < 0) {
        return res.status(400).json({ sucesso: false, erro: "Quantidade inválida." });
      }

      medicamento.quantidade = Number(medicamento.quantidade || 0) + quantidade;
    }

    if (req.body.nome !== undefined) medicamento.nome = String(req.body.nome).trim();
    if (req.body.unidade !== undefined) medicamento.unidade = String(req.body.unidade);
    if (req.body.categoria !== undefined) medicamento.categoria = String(req.body.categoria);

    writeDB(db);
    res.json({ sucesso: true, medicamento });
  } catch (error) {
    console.error("Erro ao repor medicamento:", error);
    res.status(500).json({ sucesso: false, erro: "Erro ao repor medicamento." });
  }
});

app.delete("/estoque/:id", (req, res) => {
  try {
    const db = readDB();
    const antes = db.estoque.length;

    db.estoque = db.estoque.filter(x => Number(x.id) !== Number(req.params.id));

    if (db.estoque.length === antes) {
      return res.status(404).json({ sucesso: false, erro: "Medicamento não encontrado." });
    }

    writeDB(db);
    res.json({ sucesso: true, mensagem: "Medicamento removido com sucesso!" });
  } catch (error) {
    console.error("Erro ao remover medicamento:", error);
    res.status(500).json({ sucesso: false, erro: "Erro ao remover medicamento." });
  }
});

// ======================================
// STATUS DO BANCO
// ======================================

app.get("/status-banco", (req, res) => {
  try {
    const db = readDB();

    res.json({
      funcionando: true,
      caminho: DB_FILE,
      usuarios: db.usuarios.length,
      pacientes: db.pacientes.length,
      triagens: db.triagens.length,
      consultas: db.consultas.length,
      estoque: db.estoque.length
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      funcionando: false,
      erro: error.message
    });
  }
});

// ======================================
// INICIALIZAÇÃO
// ======================================

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Sistema Hospitalar rodando na porta ${PORT}`);
  });
}

module.exports = app;
