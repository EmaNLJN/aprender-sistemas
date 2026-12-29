use std::cell::RefCell;
use std::rc::Rc;

type Alcancia = Rc<RefCell<i32>>;

fn pasar(desde: &Alcancia, hacia: &Alcancia, monto: i32) -> bool {
    todo!("preguntar si alcanza, sacar y poner");
    true
}

// Ya está hecha: arma una alcancía con esa plata. La usan las pruebas.
fn alcancia(plata: i32) -> Alcancia {
    Rc::new(RefCell::new(plata))
}