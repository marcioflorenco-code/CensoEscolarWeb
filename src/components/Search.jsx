import { useEffect, useState } from 'react';
import { Col, Form, Row } from 'react-bootstrap';
import * as yup from 'yup';

const API_BASE = 'http://localhost:5000';

// Campo numérico: campo vazio vira "undefined" para cair na mensagem de obrigatório
const numero = (mensagemTipo) =>
  yup
    .number() 
    .transform((valor, original) => (original === '' ? undefined : valor)) 
    .typeError(mensagemTipo);

// Traduz o erro do fetch em uma mensagem que explica o que aconteceu em comunicaçao com a API
const descreverErro = (error) =>
  error.message.startsWith('Status')
    ? `a API respondeu com ${error.message.toLowerCase()}.`
    : 'não foi possível conectar à API. Verifique se o json-server está rodando na porta 5000.';

const anoAtual = new Date().getFullYear(); //valor atual , impede de ser o valor digitado ser no futuro

// Regras de validação do formulário
const schema = yup.object({
  no_entidade: yup
    .string()
    .trim()
    .required('Informe o nome da instituição.')
    .min(3, 'O nome deve ter pelo menos 3 caracteres.')
    .max(150, 'O nome deve ter no máximo 150 caracteres.'),
  co_entidade: numero('Informe um código válido.')
    .required('Informe o código da entidade.')
    .integer('O código deve ser um número inteiro.')
    .positive('O código deve ser maior que zero.')
    .test(
      'oito-digitos',
      'O código da entidade deve ter 8 dígitos.',
      (v) => v === undefined || String(v).length === 8,
    ),
  no_uf: yup.string().required('Selecione a UF.'),
  no_municipio: yup.string().required('Selecione o município.'),
  nu_ano_censo: numero('Informe um ano válido.')
    .required('Informe o ano do censo.')
    .integer('O ano deve ser um número inteiro.')
    .min(2007, 'O ano deve ser 2007 ou posterior.')
    .max(anoAtual, `O ano não pode ser maior que ${anoAtual}.`),
  qt_mat_bas: numero('Informe um número válido.')
    .required('Informe o total de matrículas.')
    .integer('O total deve ser um número inteiro.')
    .min(0, 'O total não pode ser negativo.'),
});

export default function Search({ onSalvar, onErro }) {
  const [form, setForm] = useState({
    no_entidade: '',
    co_entidade: '',
    no_uf: '',
    sg_uf: '',
    co_uf: '',
    no_municipio: '',
    co_municipio: '',
    nu_ano_censo: '',
    qt_mat_bas: '',
  });
  const [erros, setErros] = useState({});
  const [estados, setEstados] = useState([]);
  const [municipios, setMunicipios] = useState([]);

  // Estados carregados quando o modal abre (logo o Search monta junto com ele)
  //executa o codigo quando o componente e montado
  useEffect(() => { 
    fetch(`${API_BASE}/estados`) 
      .then((response) => {
        if (!response.ok) throw new Error(`Status ${response.status}`); 
        return response.json();  
      })
      .then((dados) => setEstados(dados)) 
      .catch((error) => {  
        console.log('Erro ao carregar os estados.', error);
        onErro(`Não foi possível carregar os estados: ${descreverErro(error)}`);
      });
  }, []);

  // Limpa o erro de um campo assim que o usuário volta a mexer nele
  const limparErro = (...campos) => { 
    setErros((anterior) => {
      const novo = { ...anterior };
      campos.forEach((c) => delete novo[c]); 
      return novo; 
    });
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((anterior) => ({ ...anterior, [name]: value })); 
    limparErro(name); 
  };

  // Ao escolher o estado preenche sigla/codigo e busca os municípios dele
  const handleEstado = (event) => {
    const nomeUf = event.target.value;
    const estado = estados.find((e) => e.nome === nomeUf);

    //atualiza o formulario
    setForm((anterior) => ({
      ...anterior,
      no_uf: nomeUf,
      sg_uf: estado ? estado.sigla : '',
      co_uf: estado ? estado.id : '',
      no_municipio: '',
      co_municipio: '',
    }));
    limparErro('no_uf', 'no_municipio');
    setMunicipios([]);

    if (!estado) return;

    // pesquisa apenas municipios pertecentes ao estado selecionado buscando na API
    fetch(`${API_BASE}/municipios?uf_id=${estado.id}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Status ${response.status}`);
        return response.json();
      })
      .then((dados) => setMunicipios(dados)) //lista os municipios de maneira atualizada
      .catch((error) => {
        console.log('Erro ao carregar os municípios.', error);
        onErro(`Não foi possível carregar os municípios: ${descreverErro(error)}`);
      });
  };

  // Ao escolher o município: preenche o código dele
  const handleMunicipio = (event) => {
    const nome = event.target.value;
    const municipio = municipios.find((m) => m.nome === nome);

    setForm((anterior) => ({
      ...anterior,
      no_municipio: nome,
      co_municipio: municipio ? municipio.id : '',
    }));
    limparErro('no_municipio');
  };


  //controla o envio e a validaçao de todos os dados
  const handleSubmit = async (event) => {
    event.preventDefault(); 

    try {
      await schema.validate(form, { abortEarly: false });
      setErros({}); 
      onSalvar(form);
    } catch (err) {
      if (err.name !== 'ValidationError') throw err;
      const novosErros = {};
      err.inner.forEach((e) => {
        
        if (e.path && !novosErros[e.path]) novosErros[e.path] = e.message;
      });
      setErros(novosErros);
    }
  };

  return (
    // noValidate: desliga a validação nativa do navegador, quem valida é o yup
    <Form id="form-instituicao" onSubmit={handleSubmit} noValidate>
      <Row className="mb-3">
        <Form.Group as={Col} md="8" controlId="no_entidade">
          <Form.Label>Nome da instituição</Form.Label>
          <Form.Control
            type="text"
            name="no_entidade"
            value={form.no_entidade}
            onChange={handleChange}
            isInvalid={!!erros.no_entidade}
          />
          <Form.Control.Feedback type="invalid">
            {erros.no_entidade}
          </Form.Control.Feedback>
        </Form.Group>
        <Form.Group as={Col} md="4" controlId="co_entidade">
          <Form.Label>Código da entidade</Form.Label>
          <Form.Control
            type="number"
            name="co_entidade"
            value={form.co_entidade}
            onChange={handleChange}
            isInvalid={!!erros.co_entidade}
          />
          <Form.Control.Feedback type="invalid">
            {erros.co_entidade}
          </Form.Control.Feedback>
        </Form.Group>
      </Row>

      <Row className="mb-3">
        <Form.Group as={Col} md="6" controlId="no_uf">
          <Form.Label>UF</Form.Label>
          <Form.Select
            name="no_uf"
            value={form.no_uf}
            onChange={handleEstado}
            isInvalid={!!erros.no_uf}
          >
            <option value="">Selecione a UF</option>
            {estados.map((e) => (
              <option key={e.id} value={e.nome}>{e.nome}</option>
            ))}
          </Form.Select>
          <Form.Control.Feedback type="invalid">
            {erros.no_uf}
          </Form.Control.Feedback>
        </Form.Group>
        <Form.Group as={Col} md="3" controlId="sg_uf">
          <Form.Label>Sigla da UF</Form.Label>
          <Form.Control type="text" name="sg_uf" value={form.sg_uf} disabled />
        </Form.Group>
        <Form.Group as={Col} md="3" controlId="co_uf">
          <Form.Label>Código da UF</Form.Label>
          <Form.Control type="number" name="co_uf" value={form.co_uf} disabled />
        </Form.Group>
      </Row>

      <Row className="mb-3">
        <Form.Group as={Col} md="8" controlId="no_municipio">
          <Form.Label>Município</Form.Label>
          <Form.Select
            name="no_municipio"
            value={form.no_municipio}
            onChange={handleMunicipio}
            disabled={!form.co_uf}
            isInvalid={!!erros.no_municipio}
          >
            <option value="">Selecione o município</option>
            {municipios.map((m) => (
              <option key={m.id} value={m.nome}>{m.nome}</option>
            ))}
          </Form.Select>
          <Form.Control.Feedback type="invalid">
            {erros.no_municipio}
          </Form.Control.Feedback>
        </Form.Group>
        <Form.Group as={Col} md="4" controlId="co_municipio">
          <Form.Label>Código do município</Form.Label>
          <Form.Control type="number" name="co_municipio" value={form.co_municipio} disabled />
        </Form.Group>
      </Row>

      <Row>
        <Form.Group as={Col} md="6" controlId="nu_ano_censo">
          <Form.Label>Ano do censo</Form.Label>
          <Form.Control
            type="number"
            name="nu_ano_censo"
            value={form.nu_ano_censo}
            onChange={handleChange}
            isInvalid={!!erros.nu_ano_censo}
          />
          <Form.Control.Feedback type="invalid">
            {erros.nu_ano_censo}
          </Form.Control.Feedback>
        </Form.Group>
        <Form.Group as={Col} md="6" controlId="qt_mat_bas">
          <Form.Label>Total de matrículas</Form.Label>
          <Form.Control
            type="number"
            name="qt_mat_bas"
            min="0"
            value={form.qt_mat_bas}
            onChange={handleChange}
            isInvalid={!!erros.qt_mat_bas}
          />
          <Form.Control.Feedback type="invalid">
            {erros.qt_mat_bas}
          </Form.Control.Feedback>
        </Form.Group>
      </Row>
    </Form>
  );
}
