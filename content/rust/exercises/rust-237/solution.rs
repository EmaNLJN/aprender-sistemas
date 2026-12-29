struct Nodo {
    valor: i32,
    izquierda: Arbol,
    derecha: Arbol,
}

type Arbol = Option<Box<Nodo>>;

fn rotar_derecha(arbol: Arbol) -> Arbol {
    if let Some(mut raiz) = arbol {
        if let Some(mut hijo) = raiz.izquierda.take() {
            raiz.izquierda = hijo.derecha.take();
            hijo.derecha = Some(raiz);
            return Some(hijo);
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