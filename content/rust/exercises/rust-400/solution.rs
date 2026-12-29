struct Cosa {
    nombre: String,
    tachada: bool,
}

struct Lista {
    cosas: Vec<Cosa>,
}

impl Lista {
    fn tachar(&mut self, numero: usize) -> Result<String, String> {
        if numero == 0 || numero > self.cosas.len() {
            return Err(format!("no hay una {numero}"));
        }
        let cosa = &mut self.cosas[numero - 1];
        cosa.tachada = true;
        Ok(cosa.nombre.clone())
    }
}

// Ya está hecha: arma una lista con todo sin tachar. La usan las pruebas.
fn lista_de(nombres: &[&str]) -> Lista {
    let mut cosas = vec![];
    for nombre in nombres {
        cosas.push(Cosa { nombre: nombre.to_string(), tachada: false });
    }
    Lista { cosas }
}