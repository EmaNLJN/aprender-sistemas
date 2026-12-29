struct Cosa {
    nombre: String,
    tachada: bool,
}

struct Lista {
    cosas: Vec<Cosa>,
}

impl Lista {
    fn nueva() -> Lista {
        Lista { cosas: vec![] }
    }

    fn agregar(&mut self, nombre: &str) -> bool {
        todo!("buscar primero, y anotar si no estaba")
    }

    fn faltan(&self) -> usize {
        todo!("las que no están tachadas")
    }
}