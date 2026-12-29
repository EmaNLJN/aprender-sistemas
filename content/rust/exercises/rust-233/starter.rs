struct Nodo {
    valor: i32,
    izquierda: Arbol,
    derecha: Arbol,
}

type Arbol = Option<Box<Nodo>>;

fn contar(arbol: &Arbol) -> usize {
    todo!("la raíz, más cada lado");
    0
}

// Ya están hechas: arman árboles a mano. Las usan las pruebas.
fn nodo(valor: i32, izquierda: Arbol, derecha: Arbol) -> Arbol {
    Some(Box::new(Nodo { valor, izquierda, derecha }))
}

fn hoja(valor: i32) -> Arbol {
    nodo(valor, None, None)
}