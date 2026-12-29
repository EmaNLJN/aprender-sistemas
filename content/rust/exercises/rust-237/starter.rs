struct Nodo {
    valor: i32,
    izquierda: Arbol,
    derecha: Arbol,
}

type Arbol = Option<Box<Nodo>>;

fn rotar_derecha(arbol: Arbol) -> Arbol {
    if let Some(mut raiz) = arbol {
        if let Some(mut hijo) = raiz.izquierda.take() {
            todo!("el hijo sube, y la raíz baja a su derecha")
        }
        return Some(raiz);
    }
    None
}

// Ya están hechas: arman árboles a mano. Las usan las pruebas.
fn nodo(valor: i32, izquierda: Arbol, derecha: Arbol) -> Arbol {
    Some(Box::new(Nodo { valor, izquierda, derecha }))
}

fn hoja(valor: i32) -> Arbol {
    nodo(valor, None, None)
}

// Ya está hecha: muestra la forma del árbol. 5(2,-) es un 5 con un 2 a la izquierda y nadie a la derecha.
fn forma(arbol: &Arbol) -> String {
    if let Some(raiz) = arbol {
        if raiz.izquierda.is_none() && raiz.derecha.is_none() {
            return format!("{}", raiz.valor);
        }
        return format!("{}({},{})", raiz.valor, forma(&raiz.izquierda), forma(&raiz.derecha));
    }
    String::from("-")
}