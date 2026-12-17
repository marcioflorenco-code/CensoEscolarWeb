import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Col,
  Form,
  Modal,
  OverlayTrigger,
  Row,
  Table,
  Tooltip,
} from 'react-bootstrap';
import { FaPlus, FaTrash } from 'react-icons/fa';
import { FaMagnifyingGlass } from 'react-icons/fa6';
import { formatarNumero, rankingPorMatriculas } from '../utils/ranking';
import Search from '../components/Search';

// Endereço da API (json-server) que fornece os dados das instituições
const API_URL = 'http://localhost:5000/instituicoesensino';

// Traduz o erro do fetch em uma mensagem que explica o que aconteceu
const descreverErro = (error) =>
  error.message.startsWith('Status')
    ? `a API respondeu com ${error.message.toLowerCase()}.`
    : 'não foi possível conectar à API. Verifique se o json-server está rodando na porta 5000.';

const InstituicaoEnsino = () => {
  const [instituicoesEnsino, setInstituicoesEnsino] = useState([]);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);
  // Erro mostrado dentro do modal (separado do erro da página)
  const [erroModal, setErroModal] = useState(null);

  // Controle do modal de adicionar
  const [mostrarModalAdicionar, setMostrarModalAdicionar] = useState(false);

  const abrirModalAdicionar = () => {
    setErroModal(null);
    setMostrarModalAdicionar(true);
  };
  const fecharModalAdicionar = () => {
    setErroModal(null);
    setMostrarModalAdicionar(false);
  };

  // Carrega as IEs da API ao abrir a tela (array vazio = executa só na montagem)
  useEffect(() => {
    fetch(API_URL)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Status ${response.status}`);
        }
        return response.json();
      })
      .then((dados) => setInstituicoesEnsino(dados))
      .catch((error) => {
        console.log('Erro ao carregar as IEs.', error);
        setErro('Não foi possível carregar as Instituições de Ensino.');
      });
  }, []);

  // Ranking das 10 IEs da Paraíba com mais matrículas (recalculado quando a lista muda)
  const top10 = useMemo( 
    () => rankingPorMatriculas(instituicoesEnsino, 10),
    [instituicoesEnsino],
  );

  // sem ação
  const buscarHandleClick = (event) => {};

  const removerHandleClick = (id) => {
    if (!window.confirm('Deseja realmente remover esta Instituição de Ensino?')) {
      return;
    }

    fetch(`${API_URL}/${id}`, { //envia uma solicitaçao pararemover um registro especifico
      method: 'DELETE',
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Status ${response.status}`);
        }

        // Só remove da tabela depois que a API confirmou a remoção
        setInstituicoesEnsino((anteriores) =>
          anteriores.filter((ie) => ie.id !== id), 
        );
      })
      .catch((error) => {
        console.log('Erro ao remover a IE.', error);
        setErro('Não foi possível remover a Instituição de Ensino.');
      });
  };

  // Recebe os dados do formulário do Search e grava na API (POST)
  const salvarHandle = (dados) => {
    setErroModal(null);
    setSucesso(null);

    // Impede código de entidade repetido
    const jaExiste = instituicoesEnsino.some(
      (ie) => ie.co_entidade === Number(dados.co_entidade),
    );
    if (jaExiste) {
      setErroModal(
        `Já existe uma instituição cadastrada com o código ${dados.co_entidade}.`,
      );
      return;
    }

    // Campos numéricos precisam ir como número para o ranking funcionar
    const nova = {
      ...dados, //copia os campos recebidos do formulario
      co_entidade: Number(dados.co_entidade), //(number)informaçoes sao convertidas para numero
      co_uf: Number(dados.co_uf),
      co_municipio: Number(dados.co_municipio),
      nu_ano_censo: Number(dados.nu_ano_censo),
      qt_mat_bas: Number(dados.qt_mat_bas),
      qt_mat_inf: 0,
      qt_mat_fund: 0,
      qt_mat_med: 0,
    };

    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify(nova), 
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Status ${response.status}`);
        }
        return response.json();
      })
      .then((criada) => {
        // A API devolve o registro já com o id gerado
        setInstituicoesEnsino((anteriores) => [...anteriores, criada]);
        setSucesso(`"${criada.no_entidade}" adicionada (id ${criada.id}).`); 
        fecharModalAdicionar(); 
      })
      .catch((error) => {
        console.log('Erro ao adicionar a IE.', error);
        setErroModal(
          `Não foi possível adicionar a Instituição de Ensino: ${descreverErro(error)}`,
        );
      });
  };

  return (
    <>
      <h2 className="pt-4">
        TOP 10 Instituições de ensino com mais matrículas na Paraíba
      </h2>
      <p className="text-muted">Ranking por matrículas totais</p>

      {erro && (
        <Alert variant="danger" dismissible onClose={() => setErro(null)}>
          {erro}
        </Alert>
      )}

      {sucesso && (
        <Alert variant="success" dismissible onClose={() => setSucesso(null)}>
          {sucesso}
        </Alert>
      )}

      {/* Barra de pesquisa e botão de adicionar */}
      <Row className="mb-2">
        <Col xs="10" lg="10">
          <Form.Control type="text" placeholder="Busca" />
        </Col>
        <Col xs="2" lg="2" className="d-flex gap-2">
          <OverlayTrigger placement="top" overlay={<Tooltip>Buscar</Tooltip>}>
            <Button aria-label="Buscar" onClick={buscarHandleClick}>
              <FaMagnifyingGlass />
            </Button>
          </OverlayTrigger>
          <OverlayTrigger placement="top" overlay={<Tooltip>Adicionar</Tooltip>}>
            <Button
              type="button"
              aria-label="Adicionar instituição"
              onClick={abrirModalAdicionar}
            >
              <FaPlus />
            </Button>
          </OverlayTrigger>
        </Col>
      </Row>

      <Table striped bordered hover responsive>
        <thead>
          <tr>
            <th>posição</th>
            <th>Instituição</th>
            <th>Município</th>
            <th className="text-end">Infantil</th>
            <th className="text-end">Fundamental</th>
            <th className="text-end">Médio</th>
            <th className="text-end">Total de matriculas</th>
            <th className="text-center">Ações</th>
          </tr>
        </thead>
        <tbody>
          {top10.map((instituicao) => (
            <tr key={instituicao.id}>
              <td>
                {/* Top 3 em destaque (warning) */}
                <Badge bg={instituicao.posicao <= 3 ? 'warning' : 'secondary'}>
                  {instituicao.posicao}º
                </Badge>
              </td>
              <td>{instituicao.no_entidade}</td>
              <td>{instituicao.no_municipio}</td>
              <td className="text-end">
                {formatarNumero(instituicao.qt_mat_inf)}
              </td>
              <td className="text-end">
                {formatarNumero(instituicao.qt_mat_fund)}
              </td>
              <td className="text-end">
                {formatarNumero(instituicao.qt_mat_med)}
              </td>
              <td className="text-end fw-bold">
                {formatarNumero(instituicao.qt_mat_bas)}
              </td>
              <td className="text-center">
                <OverlayTrigger
                  placement="top"
                  overlay={<Tooltip>Remover</Tooltip>}
                >
                  <Button
                    variant="danger"
                    size="sm"
                    aria-label={`Remover ${instituicao.no_entidade}`}
                    onClick={() => removerHandleClick(instituicao.id)}
                  >
                    <FaTrash />
                  </Button>
                </OverlayTrigger>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      {/* Modal do Bootstrap aberto pelo botão de adicionar */}
      <Modal
        show={mostrarModalAdicionar}
        onHide={fecharModalAdicionar}
        centered
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title>Adicionar instituição</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {erroModal && (
            <Alert variant="danger" dismissible onClose={() => setErroModal(null)}>
              {erroModal}
            </Alert>
          )}
          <Search onSalvar={salvarHandle} onErro={setErroModal} />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={fecharModalAdicionar}>
            Fechar
          </Button>
          {/* form="form-instituicao" liga este botão ao formulário do Search */}
          <Button variant="primary" type="submit" form="form-instituicao">
            Salvar
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default InstituicaoEnsino;
