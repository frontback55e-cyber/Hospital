const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();

// ======================================
// CONFIGURAÇÕES
// ======================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

app.use(express.static(
  path.join(__dirname, "../frontend")
));

// ======================================
// BANCO DE DADOS
// ======================================

const DB_FILE = path.join(
  __dirname,
  "../backend/db.json"
);

console.log("Caminho do banco:", DB_FILE);

function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    throw new Error(
      "Arquivo db.json não encontrado em: " + DB_FILE
    );
  }

  try {
    const data = JSON.parse(
      fs.readFileSync(DB_FILE, "utf8")
    );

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

  } catch (error) {
    console.error("Erro ao ler banco:", error);
    throw error;
  }
}

function writeDB(data) {
  const pasta = path.dirname(DB_FILE);

  if (!fs.existsSync(pasta)) {
    fs.mkdirSync(pasta, { recursive: true });
  }

  fs.writeFileSync(
    DB_FILE,
    JSON.stringify(data, null, 2),
    "utf8"
  );
}

// ======================================
// USUÁRIOS - LISTAR
// ======================================

app.get("/usuarios", (req, res) => {
  try {
    const db = readDB();

    const usuarios = db.usuarios.map(u => ({
      id: u.id,
      usuario: u.usuario,
      tipo: u.tipo
    }));

    return res.json(usuarios);

  } catch (error) {
    console.error("Erro ao listar usuários:", error);

    return res.status(500).json({
      erro: "Erro ao buscar usuários"
    });
  }
});

// ======================================
// USUÁRIOS - CADASTRAR
// ======================================

app.post("/usuarios", (req, res) => {
  try {
    const db = readDB();
    const b = req.body || {};

    const usuario = String(b.usuario || "").trim();
    const senha = String(b.senha || "");
    const tipo = String(b.tipo || "").trim();

    if (!usuario || !senha || !tipo) {
      return res.status(400).json({
        erro: "Preencha todos os campos."
      });
    }

    const existente = db.usuarios.find(u =>
      String(u.usuario || "").trim().toLowerCase() ===
      usuario.toLowerCase()
    );

    if (existente) {
      return res.status(409).json({
        erro: "Esse usuário já está cadastrado."
      });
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

    return res.status(201).json({
      sucesso: true,
      mensagem: "Usuário cadastrado com sucesso!",
      usuario: {
        id: novoUsuario.id,
        usuario: novoUsuario.usuario,
        tipo: novoUsuario.tipo
      }
    });

  } catch (error) {
    console.error("Erro ao cadastrar usuário:", error);

    return res.status(500).json({
      erro: "Erro ao cadastrar usuário."
    });
  }
});

// ======================================
// USUÁRIOS - EXCLUIR
// ======================================

app.delete("/usuarios/:id", (req, res) => {
  try {
    const db = readDB();
    const identificador = String(req.params.id);

    const quantidadeAntes = db.usuarios.length;

    db.usuarios = db.usuarios.filter(u =>
      String(u.id) !== identificador
    );

    if (db.usuarios.length === quantidadeAntes) {
      return res.status(404).json({
        sucesso: false,
        erro: "Usuário não encontrado."
      });
    }

    writeDB(db);

    return res.json({
      sucesso: true,
      mensagem: "Usuário excluído com sucesso!"
    });

  } catch (error) {
    console.error("Erro ao excluir usuário:", error);

    return res.status(500).json({
      sucesso: false,
      erro: "Erro ao excluir usuário."
    });
  }
});

// ======================================
// ROTA INICIAL
// ======================================

app.get("/", (req, res) => {
  res.send("Sistema Hospitalar funcionando!");
});

// ======================================
// TESTE DO SERVIDOR
// ======================================

app.get("/health", (req, res) => {
  res.json({
    sucesso: true,
    mensagem: "Servidor funcionando!"
  });
});

// ======================================
// LOGIN
// ======================================

app.post("/login", (req, res) => {
  try {
    const db = readDB();

    const usuario = String(
      req.body.usuario || ""
    ).trim();

    const senha = String(
      req.body.senha || ""
    );

    console.log("Tentativa de login:", usuario);

    const user = db.usuarios.find(u =>
      String(u.usuario || "").trim() === usuario &&
      String(u.senha || "") === senha
    );

    if (!user) {
      return res.status(401).json({
        erro: "Login inválido"
      });
    }

    return res.json({
      usuario: user.usuario,
      tipo: user.tipo
    });

  } catch (error) {
    console.error("Erro no login:", error);

    return res.status(500).json({
      erro: "Erro interno ao realizar login"
    });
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
    console.error("Erro no atendimento:", error);

    res.status(500).json({
      erro: "Erro ao cadastrar paciente"
    });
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

    if (temperatura >= 39) {
      risco = "vermelho";
    } else if (temperatura >= 38) {
      risco = "amarelo";
    } else if (!risco) {
      risco = "verde";
    }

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
    console.error("Erro na triagem:", error);

    res.status(500).json({
      erro: "Erro ao registrar triagem"
    });
  }
});

// ======================================
// LISTAR TRIAGENS
// ======================================

app.get("/triagens", (req, res) => {
  try {
    const db = readDB();
    res.json(db.triagens);

  } catch (error) {
    console.error("Erro ao listar triagens:", error);

    res.status(500).json({
      erro: "Erro ao buscar triagens"
    });
  }
});

// ======================================
// LISTA DE MEDICAÇÕES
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

// ======================================
// ESTOQUE - FUNÇÃO DE BAIXA
// ======================================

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

// ======================================
// CONSULTA - SALVA E BAIXA ESTOQUE
// ======================================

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

    const itemBaixado = baixarEstoque(
      db,
      req.body.medicacao,
      quantidade
    );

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
    console.error("Erro na consulta:", error);

    res.status(500).json({
      erro: "Erro ao registrar consulta"
    });
  }
});

// ======================================
// ALTA
// ======================================

app.post("/alta", (req, res) => {
  try {
    const db = readDB();
    const nomePaciente = String(
      req.body.paciente || ""
    ).trim();

    let itemBaixado = null;

    if (req.body.medicacao) {
      itemBaixado = baixarEstoque(
        db,
        req.body.medicacao,
        Number(req.body.quantidade || 1)
      );
    }

    const triagem = db.triagens.find(t =>
      String(t.nome || "").trim().toLowerCase() ===
      nomePaciente.toLowerCase()
    );

    if (triagem) {
      triagem.status = "alta";
    }

    writeDB(db);

    res.json({
      ok: true,
      paciente: nomePaciente,
      estoqueAtual: itemBaixado ? itemBaixado.quantidade : null
    });

  } catch (error) {
    console.error("Erro na alta:", error);

    res.status(500).json({
      erro: "Erro ao registrar alta"
    });
  }
});

// ======================================
// MEDICAÇÕES
// ======================================

app.get("/medicacoes", (req, res) => {
  try {
    const db = readDB();
    res.json(db.consultas);

  } catch (error) {
    console.error("Erro ao buscar medicações:", error);

    res.status(500).json({
      erro: "Erro ao buscar medicações"
    });
  }
});

// ======================================
// VERIFICAR BANCO
// ======================================

app.get("/status-banco", (req, res) => {
  try {
    const db = readDB();

    res.json({
      funcionando: true,
      usuarios: db.usuarios.length,
      pacientes: db.pacientes.length,
      triagens: db.triagens.length,
      consultas: db.consultas.length
    });

  } catch (error) {
    res.status(500).json({
      funcionando: false,
      erro: error.message
    });
  }
});

// ======================================
// EXCLUIR TRIAGEM
// ======================================

app.delete("/triagens/:id", (req, res) => {
  try {
    const db = readDB();
    const id = Number(req.params.id);

    db.triagens = db.triagens.filter(t => t.id !== id);

    writeDB(db);

    res.json({ ok: true });

  } catch (error) {
    console.error("Erro ao excluir triagem:", error);

    res.status(500).json({
      erro: "Erro ao excluir triagem"
    });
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
      paciente: String(
        b.paciente || b.nome || b.nomePaciente || ""
      ).trim(),
      localTipo: String(
        b.localTipo || b.tipo || "GUICHÊ"
      ).trim(),
      localNumero: String(
        b.localNumero || b.guiche || b.numero || b.local || ""
      ).trim(),
      data: new Date().toISOString()
    };

    if (!chamada.paciente || !chamada.localNumero) {
      return res.status(400).json({
        erro: "Informe paciente e guichê.",
        recebido: b
      });
    }

    db.tvAtual = chamada;

    db.tvHistorico = [
      chamada,
      ...(db.tvHistorico || [])
    ].slice(0, 20);

    writeDB(db);

    res.json({
      mensagem: "Paciente enviado!",
      chamada
    });

  } catch (error) {
    console.error("Erro ao chamar paciente:", error);

    res.status(500).json({
      erro: "Erro ao chamar paciente"
    });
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
    console.error("Erro ao buscar chamada:", error);

    res.status(500).json({
      erro: "Erro ao buscar chamada"
    });
  }
});

// ======================================
// ESTOQUE / ALMOXARIFADO
// ======================================


// ======================================
// ESTOQUE / ALMOXARIFADO
// ======================================

// LISTAR MEDICAMENTOS

// ================================
// ESTOQUE / ALMOXARIFADO
// ================================

// LISTAR MEDICAMENTOS
app.get("/estoque", (req, res) => {
  try {
    const db = readDB();

    if (!Array.isArray(db.estoque)) {
      db.estoque = [];
      writeDB(db);
    }

    return res.status(200).json(db.estoque);
  } catch (error) {
    console.error("Erro ao buscar estoque:", error);

    return res.status(500).json({
      sucesso: false,
      erro: error.message
    });
  }
});

// CADASTRAR MEDICAMENTO
app.post("/estoque", (req, res) => {
  try {
    const db = readDB();

    if (!Array.isArray(db.estoque)) {
      db.estoque = [];
    }

    const { nome, quantidade, unidade, categoria } = req.body;

    if (!nome || quantidade === undefined || quantidade === "" || !unidade) {
      return res.status(400).json({
        sucesso: false,
        mensagem: "Preencha o nome, a quantidade e a unidade do medicamento."
      });
    }

    const quantidadeNumero = Number(quantidade);

    if (!Number.isFinite(quantidadeNumero) || quantidadeNumero < 0) {
      return res.status(400).json({
        sucesso: false,
        mensagem: "Informe uma quantidade válida."
      });
    }

    const medicamento = {
      id: Date.now().toString(),
      nome: String(nome).trim(),
      quantidade: quantidadeNumero,
      unidade: String(unidade).trim(),
      categoria: categoria ? String(categoria).trim() : "",
      createdAt: new Date().toISOString()
    };

    db.estoque.push(medicamento);
    writeDB(db);

    return res.status(201).json({
      sucesso: true,
      mensagem: "Medicamento cadastrado com sucesso!",
      medicamento: medicamento
    });
  } catch (error) {
    console.error("Erro ao cadastrar medicamento:", error);

    return res.status(500).json({
      sucesso: false,
      mensagem: "Erro ao salvar medicamento.",
      erro: error.message
    });
  }
});

// ATUALIZAR MEDICAMENTO
app.patch("/estoque/:id", (req, res) => {
  try {
    const db = readDB();

    if (!Array.isArray(db.estoque)) {
      db.estoque = [];
    }

    const id = String(req.params.id);

    const indice = db.estoque.findIndex(
      item => String(item.id) === id
    );

    if (indice === -1) {
      return res.status(404).json({
        sucesso: false,
        mensagem: "Medicamento não encontrado."
      });
    }

    const atual = db.estoque[indice];

    const atualizado = {
      ...atual,
      ...req.body,
      id: atual.id
    };

    if (req.body.quantidade !== undefined) {
      const quantidade = Number(req.body.quantidade);

      if (!Number.isFinite(quantidade) || quantidade < 0) {
        return res.status(400).json({
          sucesso: false,
          mensagem: "Quantidade inválida."
        });
      }

      atualizado.quantidade = quantidade;
    }

    db.estoque[indice] = atualizado;
    writeDB(db);

    return res.status(200).json({
      sucesso: true,
      mensagem: "Estoque atualizado com sucesso!",
      medicamento: atualizado
    });
  } catch (error) {
    console.error("Erro ao atualizar estoque:", error);

    return res.status(500).json({
      sucesso: false,
      mensagem: "Erro ao atualizar medicamento.",
      erro: error.message
    });
  }
});

// ATUALIZAR MEDICAMENTO VIA PUT
app.put("/estoque/:id", (req, res) => {
  try {
    const db = readDB();

    if (!Array.isArray(db.estoque)) {
      db.estoque = [];
    }

    const id = String(req.params.id);

    const indice = db.estoque.findIndex(
      item => String(item.id) === id
    );

    if (indice === -1) {
      return res.status(404).json({
        sucesso: false,
        mensagem: "Medicamento não encontrado."
      });
    }

    const atual = db.estoque[indice];

    db.estoque[indice] = {
      ...atual,
      ...req.body,
      id: atual.id
    };

    writeDB(db);

    return res.status(200).json({
      sucesso: true,
      mensagem: "Medicamento atualizado com sucesso!",
      medicamento: db.estoque[indice]
    });
  } catch (error) {
    console.error("Erro ao atualizar medicamento:", error);

    return res.status(500).json({
      sucesso: false,
      mensagem: "Erro ao atualizar medicamento.",
      erro: error.message
    });
  }
});

// EXCLUIR MEDICAMENTO
app.delete("/estoque/:id", (req, res) => {
  try {
    const db = readDB();

    if (!Array.isArray(db.estoque)) {
      db.estoque = [];
    }

    const id = String(req.params.id);

    const indice = db.estoque.findIndex(
      item => String(item.id) === id
    );

    if (indice === -1) {
      return res.status(404).json({
        sucesso: false,
        mensagem: "Medicamento não encontrado."
      });
    }

    const removido = db.estoque.splice(indice, 1)[0];

    writeDB(db);

    return res.status(200).json({
      sucesso: true,
      mensagem: "Medicamento excluído com sucesso!",
      medicamento: removido
    });
  } catch (error) {
    console.error("Erro ao excluir medicamento:", error);

    return res.status(500).json({
      sucesso: false,
      mensagem: "Erro ao excluir medicamento.",
      erro: error.message
    });
  }
});


// ATUALIZAR MEDICAMENTO
app.put("/estoque/:id", (req, res) => {
  try {
    const db = readDB();

    const item = db.estoque.find(
      x => Number(x.id) === Number(req.params.id)
    );

    if (!item) {
      return res.status(404).json({
        erro: "Medicamento não encontrado."
      });
    }

    if (req.body.quantidade !== undefined) {
      const quantidade = Number(req.body.quantidade);

      if (!Number.isInteger(quantidade) || quantidade < 0) {
        return res.status(400).json({
          erro: "Quantidade inválida."
        });
      }

      item.quantidade = quantidade;
    }

    if (req.body.nome) {
      item.nome = String(req.body.nome).trim();
    }

    if (req.body.unidade) {
      item.unidade = req.body.unidade;
    }

    if (req.body.categoria) {
      item.categoria = req.body.categoria;
    }

    writeDB(db);

    return res.json({
      sucesso: true,
      mensagem: "Medicamento atualizado!",
      medicamento: item
    });

  } catch (error) {
    console.error("Erro ao atualizar estoque:", error);

    res.status(500).json({
      erro: "Erro ao atualizar estoque."
    });
  }
});


// REPOR ESTOQUE (COMPATIBILIDADE COM PATCH)
app.patch("/estoque/:id", (req, res) => {
  try {
    const db = readDB();

    const item = db.estoque.find(
      x => Number(x.id) === Number(req.params.id)
    );

    if (!item) {
      return res.status(404).json({
        erro: "Medicamento não encontrado."
      });
    }

    const quantidade = Number(req.body.quantidade);

    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      return res.status(400).json({
        erro: "Informe uma quantidade válida."
      });
    }

    item.quantidade =
      Number(item.quantidade || 0) + quantidade;

    writeDB(db);

    return res.json({
      sucesso: true,
      mensagem: "Estoque atualizado com sucesso!",
      medicamento: item
    });

  } catch (error) {
    console.error("Erro ao repor estoque:", error);

    res.status(500).json({
      erro: "Erro ao repor estoque."
    });
  }
});


// EXCLUIR MEDICAMENTO
app.delete("/estoque/:id", (req, res) => {
  try {
    const db = readDB();

    const indice = db.estoque.findIndex(
      x => Number(x.id) === Number(req.params.id)
    );

    if (indice === -1) {
      return res.status(404).json({
        erro: "Medicamento não encontrado."
      });
    }

    db.estoque.splice(indice, 1);

    writeDB(db);

    return res.json({
      sucesso: true,
      ok: true,
      mensagem: "Medicamento removido do estoque."
    });

  } catch (error) {
    console.error("Erro ao remover medicamento:", error);

    res.status(500).json({
      erro: "Erro ao remover medicamento."
    });
  }
});


// Compatibilidade com páginas que usam PATCH
app.patch("/estoque/:id", (req, res) => {
  try {
    const db = readDB();

    const item = db.estoque.find(
      x => x.id === Number(req.params.id)
    );

    if (!item) {
      return res.status(404).json({
        erro: "Não encontrado"
      });
    }

    if (req.body.quantidade !== undefined) {
      item.quantidade =
        Number(item.quantidade || 0) +
        Number(req.body.quantidade || 0);
    }

    if (req.body.nome) item.nome = req.body.nome;
    if (req.body.unidade) item.unidade = req.body.unidade;
    if (req.body.categoria) item.categoria = req.body.categoria;

    writeDB(db);

    res.json({
      medicamento: item
    });

  } catch (error) {
    console.error("Erro ao atualizar estoque:", error);

    res.status(500).json({
      erro: "Erro ao atualizar estoque"
    });
  }
});

app.delete("/estoque/:id", (req, res) => {
  try {
    const db = readDB();

    db.estoque = db.estoque.filter(
      x => x.id !== Number(req.params.id)
    );

    writeDB(db);

    res.json({ ok: true });

  } catch (error) {
    console.error("Erro ao remover medicamento:", error);

    res.status(500).json({
      erro: "Erro ao remover medicamento"
    });
  }
});

// ======================================
// INICIALIZAÇÃO DO SERVIDOR
// ======================================

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `Sistema Hospitalar rodando na porta ${PORT}`
    );
  });
}

// ======================================
// EXPORTAÇÃO
// ======================================

module.exports = app;
