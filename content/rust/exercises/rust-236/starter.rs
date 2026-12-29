struct Nodo {
    valor: i32,
    izquierda: Arbol,
    derecha: Arbol,
}

type Arbol = Option<Box<Nodo>>;

fn en_orden(arbol: &Arbol, lista: &mut Vec<i32>) {
    todo!("la izquierda, la raíz y la derecha")
}

// Ya están hechas: arman árboles a mano. Las usan las pruebas.
fn nodo(valor: i32, izquierda: Arbol, derecha: Arbol) -> Arbol {
    Some(Box::new(Nodo { valor, izquierda, derecha }))
}

fn hoja(valor: i32) -> Arbol {
    nodo(valor, None, None)
}