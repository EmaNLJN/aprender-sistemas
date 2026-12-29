struct Nodo {
    valor: i32,
    izquierda: Arbol,
    derecha: Arbol,
}

type Arbol = Option<Box<Nodo>>;

fn sumar_ventas(arbol: &mut Arbol) -> i32 {
    if let Some(raiz) = &mut arbol.take() {
        return raiz.valor + sumar_ventas(&mut raiz.izquierda) + sumar_ventas(&mut raiz.derecha);
    }
    0
}

// Ya están hechas: arman árboles a mano. Las usan las pruebas.
fn nodo(valor: i32, izquierda: Arbol, derecha: Arbol) -> Arbol {
    Some(Box::new(Nodo { valor, izquierda, derecha }))
}

fn hoja(valor: i32) -> Arbol {
    nodo(valor, None, None)
}