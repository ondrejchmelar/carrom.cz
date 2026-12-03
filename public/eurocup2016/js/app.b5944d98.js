'use strict';

(function () {

    angular.module('ec2016', [
        'app.partials',
        'ui.router',
        //'ui.bootstrap', // some parts of uib conflict with ngStrap. include only needed parts of uib
        //'ui.bootstrap.modal',
        //'template/modal/backdrop.html',
        //'template/modal/window.html',
        'mgcrea.ngStrap',
        'ngCookies',
        'ngAnimate',
        'ngSanitize',
        'pascalprecht.translate'
    ]).config(["$urlRouterProvider", function ($urlRouterProvider) {
        $urlRouterProvider.rule(function ($injector, $location) {
            var path;
            path = $location.path();
            if (path[path.length - 1] === '/') {
                return path.substr(0, path.length - 1);
            }
        }).otherwise('/');
    }]).run(["$rootScope", "$filter", "$window", "$translate", function ($rootScope, $filter, $window, $translate) {
        $rootScope.pageTitle = '';

        $rootScope.isLoading = true;
        $rootScope.screenWidth = $window.screen.width;
        $rootScope.translate = function (key) {
            return $filter('translate')(key);
        };
        $rootScope.$on('$stateChangeStart', function() {
            $window.scrollTo(0,0);
        });

        $rootScope.getLanguage = function() {
            return $translate.use();
        };
        $rootScope.$on('$locationChangeSuccess', function (event, args) {
            $rootScope.isLoading = false;
        });
        $rootScope.$on('$translateChangeSuccess', function (event, data) {// ON LANGUAGE CHANGED
            $rootScope.pageTitle = $translate.instant('SITE_TITLE');
        });
        $(document).ready(function () {
            $translate('SITE_TITLE').then(function (translation) {
                    $rootScope.pageTitle = translation;
                },
                function () {
                    $rootScope.pageTitle = 'Carrom Eurocup 2016 Prague';
                });
          $(".navbar-nav li a").click(function(event) {
            $(".navbar-collapse").collapse('hide');
          });
        });
    }]);
})();
'use strict';

(function () {

    angular.module('ec2016')
        .config(["$translateProvider", function ($translateProvider) {
            $translateProvider.useLocalStorage();
            $translateProvider.useSanitizeValueStrategy('sanitizeParameters');
            $translateProvider.useStaticFilesLoader({
                prefix: 'languages/',
                suffix: '.json'
            });
            $translateProvider.registerAvailableLanguageKeys(['en', 'cs'], {
                'cs*': 'cs',
                '*': 'en'
            });
            $translateProvider.determinePreferredLanguage();
        }]);
})();
'use strict';

(function () {

    angular.module('ec2016')
        .directive('popover', function () {
            return {
                restrict: 'E',
                template: function (element, attr) {
                    return '<i class="fa fa-info-circle pull-left text-' + attr.type + ' pointer"' +
                                'data-template-url="views/templates/inc/' + attr.template + '.html"' +
                                'data-trigger="hover"' +
                                'data-animation="am-flip-x"' +
                                'data-placement="right"' +
                                'bs-popover="popover"></i>';
                },
                controller: ["$scope", "$element", "$attrs", function ($scope, $element, $attrs) {

                }]
            };
        });
})();

'use strict';

(function () {
    angular.module('ec2016')
        .filter('orderBySurname', ["$filter", function ($filter) {
            return function (list) {
                return $filter('orderBy')(list, function(name) {
                    name = $('<p>' + name + '</p>').text().trim(); // strip html
                    var split = name.split(' ');
                    if (split.length > 1) {
                        return split[split.length - 1];
                    }
                    return name;
                });
            };
        }])
        .filter('orderByCountry', ["$filter", function ($filter) {
            return function (list) {
                return $filter('localeCompareString')(list, function (panel) {
                    return $filter('translate')(panel.country);
                });
            };
        }]).filter('localeCompareString', function () {
            return function (items, fn) {
                items.sort(function (a, b) {
                    return fn(a).localeCompare(fn(b));
                });
            return items;
        };
    });
})();

'use strict';
angular.module("ngLocale", [], ["$provide", function($provide) {
var PLURAL_CATEGORY = {ZERO: "zero", ONE: "one", TWO: "two", FEW: "few", MANY: "many", OTHER: "other"};
function getDecimals(n) {
  n = n + '';
  var i = n.indexOf('.');
  return (i == -1) ? 0 : n.length - i - 1;
}

function getVF(n, opt_precision) {
  var v = opt_precision;

  if (undefined === v) {
    v = Math.min(getDecimals(n), 3);
  }

  var base = Math.pow(10, v);
  var f = ((n * base) | 0) % base;
  return {v: v, f: f};
}

$provide.value("$locale", {
  "DATETIME_FORMATS": {
    "AMPMS": [
      "dopoledne",
      "odpoledne"
    ],
    "DAY": [
      "ned\u011ble",
      "pond\u011bl\u00ed",
      "\u00fater\u00fd",
      "st\u0159eda",
      "\u010dtvrtek",
      "p\u00e1tek",
      "sobota"
    ],
    "ERANAMES": [
      "p\u0159. n. l.",
      "n. l."
    ],
    "ERAS": [
      "p\u0159. n. l.",
      "n. l."
    ],
    "FIRSTDAYOFWEEK": 0,
    "MONTH": [
      "ledna",
      "\u00fanora",
      "b\u0159ezna",
      "dubna",
      "kv\u011btna",
      "\u010dervna",
      "\u010dervence",
      "srpna",
      "z\u00e1\u0159\u00ed",
      "\u0159\u00edjna",
      "listopadu",
      "prosince"
    ],
    "SHORTDAY": [
      "ne",
      "po",
      "\u00fat",
      "st",
      "\u010dt",
      "p\u00e1",
      "so"
    ],
    "SHORTMONTH": [
      "led",
      "\u00fano",
      "b\u0159e",
      "dub",
      "kv\u011b",
      "\u010dvn",
      "\u010dvc",
      "srp",
      "z\u00e1\u0159",
      "\u0159\u00edj",
      "lis",
      "pro"
    ],
    "STANDALONEMONTH": [
      "leden",
      "\u00fanor",
      "b\u0159ezen",
      "duben",
      "kv\u011bten",
      "\u010derven",
      "\u010dervenec",
      "srpen",
      "z\u00e1\u0159\u00ed",
      "\u0159\u00edjen",
      "listopad",
      "prosinec"
    ],
    "WEEKENDRANGE": [
      5,
      6
    ],
    "fullDate": "EEEE d. MMMM y",
    "longDate": "d. MMMM y",
    "medium": "d. M. y H:mm:ss",
    "mediumDate": "d. M. y",
    "mediumTime": "H:mm:ss",
    "short": "dd.MM.yy H:mm",
    "shortDate": "dd.MM.yy",
    "shortTime": "H:mm"
  },
  "NUMBER_FORMATS": {
    "CURRENCY_SYM": "K\u010d",
    "DECIMAL_SEP": ",",
    "GROUP_SEP": "\u00a0",
    "PATTERNS": [
      {
        "gSize": 3,
        "lgSize": 3,
        "maxFrac": 3,
        "minFrac": 0,
        "minInt": 1,
        "negPre": "-",
        "negSuf": "",
        "posPre": "",
        "posSuf": ""
      },
      {
        "gSize": 3,
        "lgSize": 3,
        "maxFrac": 2,
        "minFrac": 2,
        "minInt": 1,
        "negPre": "-",
        "negSuf": "\u00a0\u00a4",
        "posPre": "",
        "posSuf": "\u00a0\u00a4"
      }
    ]
  },
  "id": "cs-cz",
  "pluralCat": function(n, opt_precision) {  var i = n | 0;  var vf = getVF(n, opt_precision);  if (i == 1 && vf.v == 0) {    return PLURAL_CATEGORY.ONE;  }  if (i >= 2 && i <= 4 && vf.v == 0) {    return PLURAL_CATEGORY.FEW;  }  if (vf.v != 0) {    return PLURAL_CATEGORY.MANY;  }  return PLURAL_CATEGORY.OTHER;}
});
}]);

'use strict';

(function () {

    var IntroController = function () {
    };
    var RulesController = function () {
    };
    var ProgramController = function () {
    };
    var ContactController = function () {
    };
    var PracticalController = function () {
    };

    angular.module('ec2016')
        .controller('IntroController', IntroController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('intro', {
                url: '/',
                templateUrl: 'views/templates/intro.html',
                controller: 'IntroController'
            });
        }])
        .controller('RulesController', RulesController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('rules', {
                url: '/rules',
                templateUrl: 'views/templates/rules.html',
                controller: 'RulesController'
            });
        }])
        .controller('ProgramController', ProgramController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('program', {
                url: '/program',
                templateUrl: 'views/templates/program.html',
                controller: 'ProgramController'
            });
        }])
        .controller('ContactController', ContactController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('contact', {
                url: '/contact',
                templateUrl: 'views/templates/contact.html',
                controller: 'ContactController'
            });
        }])
        .controller('PracticalController', PracticalController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('practical', {
                url: '/practical',
                templateUrl: 'views/templates/practical.html',
                controller: 'PracticalController'
            });
        }]);
})();
'use strict';

(function () {

    var NavbarController = function ($rootScope, $scope, $translate, $state) {
        $scope.$state = $state;
        $scope.changeLanguage = function (key) {
            $translate.use(key);
        };
        $scope.getLanguage = function() {
            return $translate.use();
        };
    };
    NavbarController.$inject = ["$rootScope", "$scope", "$translate", "$state"];

    angular.module('ec2016')
        .controller('NavbarController', NavbarController);
})();
'use strict';

(function () {

    var RegistrationController = function ($scope, $filter) {
        var nonplayer = ' <span class="glyphicon glyphicon-ban-circle" title="nonplayer"></span>';
        var u19 = ' <span class="glyphicon glyphicon-education" title="U19"></span>';
        $scope.panels = [
            {
                country: 'ITALY',
                code: 'it',
                players: [
                    'Stefano Fabiano',
                    'Rodolfo Donnini',
                    'Daniele Da Fatti',
                    'Elisa Martinelli',
                    'Paolo Martinelli',
                    'Shriyantha Weerasinghe',
                    'Vittorio Canisi',
                    'Wasantha Welikumbura',
                    'Patrick Philips',
                    'Ayesh Vanderlan',
                    'Luigi Cartolano',
                    'Niccolò Gallo',
                    'Gianluca Cristiani',
                    'Giorgio Balicchi',
                    'Dineth Hapuarachchige' + u19,
                    'Lucia Elena Ammazzalamorte',
                    'Renate Weber' + nonplayer,
                    'Esperanza Philips' + nonplayer,
                    'Geesela Weerasinghe' + u19,
                ]
            },
            {
                country: 'CZECH_REPUBLIC',
                code: 'cz',
                players: [
                    'Tomáš Chmelař',
                    'Honza Těšitel',
                    'Ondřej Chmelař',
                    'Tadeáš Matys',
                    'Zdeněk Sviták',
                    'Filip Smoljak',
                    'Romana Králová',
                    'Štěpán Smoljak' + u19,
                    'Aleš Formánek',
                    'Jiří Jirkovský',
                    'Lukáš Pavela' + u19,
                    'Franta Rezek'
                ]
            },
            {
                country: 'GERMANY',
                code: 'de',
                players: [
                    'Arif Naqvi' + nonplayer,
                    'Gunter Seibert',
                    'Johannes Jörg',
                    'Nick Humbert',
                    'Wolfgang Peter',
                    'Susanne Schackert',
                    'Frank Fehr',
                    'Jan Geister',
                    'Dirk Polchow',
                    'Kristian Rosin',
                    'Heiko Wurst',
                    'Nikola Simeonov',
                    'Armin Steiner',
                    'Hans Faller',
                    'Dirk Beyl',
                    'Thomas Vormwald',
                    'Bodo Schnoor',
                    'Sounda Rangasamy',
                    'Kanagan Santhakumar',
                    'Theivendran Kanagan',
                    'Rahim Kumala',
                    'Balendran Kanagan',
                    'Eshan Mannan',
                    'Anthony Clement',
                    'Hamed Omar',
                    'Peter Böcker',
                    'Tobias Krüger',
                    'Bernhard Sander',
                    'Steffen Eder',
                    'Thomas Janssen',
                    'Christian Russo',
                    'Paul Schneider',
                    'Armin Schneider',
                    'Uwe Schneider',
                    'Andreas Hurtig',
                ]
            },
            {
                country: 'POLAND',
                code: 'pl',
                players: [
                    'Paulina Nowakowska',
                    'Jakub Nowakowski',
                    'Jakub Sasiński' + u19,
                    'Magdalena Szczepaniak' + u19,
                    'Robert Bany',
                    'Bartosz Sasiński' + u19,
                    'Wojciech Rzewuski' + u19,
                    'Nitesh Sinha'
                ]
            },
            {
                country: 'UK',
                code: 'gb',
                players: [
                    'Nazrul Islam',
                    'Amar Sanakal',
                    'Harvey Gomes',
                    'Anhar Ali',
                    'Shuab Ahmed',
                    'Chandan Narkar',
                    'Prashant Pangare',
                    'Ish Kumar',
                    'Shaheen Miah',
                    'Badol Ahmed',
                    'Abdus Shahid',
                    'Murshad Khan',
                    'Joseph Glasberg',
                    'Aniket Shetye',
                    'Ala Miah',
                    'Mukith Hussain',
                    'Rahat Islam' + u19,
                    'Abdul Malik',
                    'Karnal Abdin',
                    'Ansar Abdin',
                ]
            },
            {
                country: 'FRANCE',
                code: 'fr',
                players: [
                    'Thierry Berthelemy',
                    'Jacques Boulanger',
                    'Annie Boulanger' + nonplayer,
                    'Stéphane Cano',
                    'Sattirabady Jupiter',
                    'Benoît Lerouge',
                    'Frédéric Lusardi',
                    'Norbert Mothe',
                    'Kandasamy Nandakumar',
                    'Fabian Pereira',
                    'Yoann Pidial',
                    'Kévin Sieger',
                    'Frédéric Tworek',
                    'Mouraly Venou',
                    'Victor Lerouge' + u19,
                    'Alfred Rajadurai'
                ]
            },
            {
                country: 'SWEDEN',
                code: 'se',
                players: [
                    'Gunnar von Arnold',
                    'Mehedi Hassan',
                ]
            },
            {
                country: 'SWITZERLAND',
                code: 'ch',
                players: [
                    'Carlito Bollin',
                    'Josef Meyer',
                    'Lorenzo Hürlimann',
                    'Viktor Baumgartner',
                    'Walter Buchmann',
                    'Kurt Scherrer',
                    'Stefan Eigenmann',
                    'Peter Baumgartner',
                    'Zina Baumgartner',
                ]
            },
            {
                country: 'SERBIA',
                code: 'rs',
                players: [
                    'Vladimir Saric',
                    'Dragomir Protic',
                    'Dragan Maric',
                    'Aleksandar Tanaskovic',
                    'Vukasin Nikitovic' + nonplayer,
                ]
            }

        ];
    };
    RegistrationController.$inject = ["$scope", "$filter"];

    angular.module('ec2016')
        .controller('RegistrationController', RegistrationController)
        .config(["$stateProvider", function ($stateProvider) {
            return $stateProvider.state('registration', {
                url: '/registration',
                templateUrl: 'views/templates/registration.html',
                controller: 'RegistrationController'
            });
        }]);
})();